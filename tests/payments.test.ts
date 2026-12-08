import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "@/backend/infra/db";
import { products } from "@/shared/catalog";
import { createCheckout, getOrderByPublicId } from "@/backend/services/orders";
import { nextOrderStatus, processPaymentNotification } from "@/backend/services/payments";
import { setGatewayForTests, verifyMercadoPagoSignature, type MpPayment, type PaymentGateway } from "@/backend/integrations/mercadopago";
import { sendOtp, verifyOtp } from "@/backend/services/otp";
import { closeDb, createLead, installFakeMailer, lastOtpCode, resetDb, sentMails } from "@/tests/helpers";

const product = products[0];
const payments = new Map<string, MpPayment>();
let preferenceCalls = 0;
let failPreference = false;
let failMail = false;

const gateway: PaymentGateway = {
  async createPreference(input) {
    preferenceCalls++;
    if (failPreference) throw new Error("mp down");
    return { id: `pref-${preferenceCalls}`, initPoint: `https://mp.test/checkout/${input.orderPublicId}` };
  },
  async createPixPayment() {
    throw new Error("Pix não usado neste teste");
  },
  async getPayment(id) {
    return payments.get(id) ?? null;
  },
};

beforeEach(async () => {
  await resetDb();
  installFakeMailer({ failNext: () => failMail });
  payments.clear();
  preferenceCalls = 0;
  failPreference = false;
  failMail = false;
  setGatewayForTests(gateway);
});
afterAll(closeDb);

async function verifiedLead() {
  const lead = await createLead();
  await sendOtp(lead.id);
  await verifyOtp(lead.id, lastOtpCode());
  sentMails.length = 0; // limpa o e-mail do OTP
  return lead;
}

async function newOrder() {
  const lead = await verifiedLead();
  const { order } = await createCheckout(lead.id, product.slug);
  return { lead, order };
}

const pay = (order: { public_id: string; amount_cents: number }, over: Partial<MpPayment> = {}): MpPayment => ({
  id: "1001",
  status: "approved",
  amountCents: order.amount_cents,
  currency: "BRL",
  externalReference: order.public_id,
  paymentMethod: "pix",
  ...over,
});

describe("criação do pedido (RF13, RN01, RN08)", () => {
  it("bloqueia pagamento sem e-mail verificado", async () => {
    const lead = await createLead();
    await expect(createCheckout(lead.id, product.slug)).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED", status: 403 });
    expect(await query("SELECT id FROM orders")).toHaveLength(0);
    expect(preferenceCalls).toBe(0);
  });

  it("cria pedido PENDENTE com o valor do catálogo do servidor", async () => {
    const { order, lead } = await newOrder();
    expect(order.status).toBe("PENDENTE");
    expect(order.amount_cents).toBe(product.priceCents);
    expect(order.lead_id).toBe(lead.id);
    expect(order.mp_init_point).toContain(order.public_id);
  });

  it("não aceita produto inexistente", async () => {
    const lead = await verifiedLead();
    await expect(createCheckout(lead.id, "produto-falso")).rejects.toMatchObject({ code: "PRODUCT_NOT_FOUND" });
  });

  it("clique duplo reaproveita o pedido pendente (sem pedidos duplicados)", async () => {
    const lead = await verifiedLead();
    const a = await createCheckout(lead.id, product.slug);
    const b = await createCheckout(lead.id, product.slug);
    expect(b.reused).toBe(true);
    expect(b.order.id).toBe(a.order.id);
    expect(preferenceCalls).toBe(1);
  });

  it("se o Mercado Pago falhar, o pedido é cancelado e o erro é seguro", async () => {
    const lead = await verifiedLead();
    failPreference = true;
    await expect(createCheckout(lead.id, product.slug)).rejects.toMatchObject({ code: "PAYMENT_PROVIDER_ERROR", status: 502 });
    const [row] = await query<{ status: string }>("SELECT status FROM orders");
    expect(row.status).toBe("CANCELADO");
  });
});

describe("regras de status (RF14)", () => {
  it.each([
    ["PENDENTE", "approved", "PAGO"],
    ["PENDENTE", "pending", "PENDENTE"],
    ["PENDENTE", "in_process", "PENDENTE"],
    ["PENDENTE", "rejected", "PENDENTE"],
    ["PENDENTE", "cancelled", "CANCELADO"],
    ["CANCELADO", "approved", "PAGO"],
    ["PAGO", "cancelled", "PAGO"],
    ["PAGO", "refunded", "PAGO"],
  ] as const)("%s + %s => %s", (current, mp, expected) => {
    expect(nextOrderStatus(current, mp)).toBe(expected);
  });
});

describe("webhook (RF17, RF18, RN06, RN07, RN09)", () => {
  it("atualiza PENDENTE -> PAGO, grava o pagamento e envia a confirmação com PDF", async () => {
    const { order } = await newOrder();
    payments.set("1001", pay(order));

    const result = await processPaymentNotification("1001");
    expect(result).toMatchObject({ result: "processed", orderStatus: "PAGO" });

    const updated = await getOrderByPublicId(order.public_id);
    expect(updated?.status).toBe("PAGO");
    expect(updated?.paid_at).not.toBeNull();

    const [p] = await query<{ status: string; mp_payment_id: string }>("SELECT status, mp_payment_id FROM payments");
    expect(p).toMatchObject({ status: "approved", mp_payment_id: "1001" });

    expect(sentMails).toHaveLength(1);
    expect(sentMails[0].to).toBe("maria@example.com");
    expect(sentMails[0].subject).toContain("confirmado");
    expect(sentMails[0].text).toContain(product.name);
    expect(sentMails[0].text).toContain("PAGO");
    const pdf = sentMails[0].attachments?.[0];
    expect(pdf?.contentType).toBe("application/pdf");
    expect(pdf?.content.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("processamento repetido do mesmo webhook não duplica nada (idempotência)", async () => {
    const { order } = await newOrder();
    payments.set("1001", pay(order));

    const first = await processPaymentNotification("1001");
    const second = await processPaymentNotification("1001");
    const third = await processPaymentNotification("1001");

    expect(first.result).toBe("processed");
    expect(second.result).toBe("duplicate");
    expect(third.result).toBe("duplicate");
    expect(sentMails).toHaveLength(1);
    expect(await query("SELECT id FROM orders")).toHaveLength(1);
    expect(await query("SELECT id FROM payments")).toHaveLength(1);
    expect(await query("SELECT id FROM webhook_events")).toHaveLength(1);
  });

  it("notificações simultâneas enviam um único e-mail", async () => {
    const { order } = await newOrder();
    payments.set("1001", pay(order));

    await Promise.all([1, 2, 3, 4].map(() => processPaymentNotification("1001")));
    expect(sentMails).toHaveLength(1);
    expect((await getOrderByPublicId(order.public_id))?.status).toBe("PAGO");
  });

  it("novo status do mesmo pagamento depois de PAGO não reenvia e-mail nem rebaixa o pedido", async () => {
    const { order } = await newOrder();
    payments.set("1001", pay(order));
    await processPaymentNotification("1001");

    payments.set("1001", pay(order, { status: "refunded" }));
    await processPaymentNotification("1001");

    expect((await getOrderByPublicId(order.public_id))?.status).toBe("PAGO");
    expect(sentMails).toHaveLength(1);
  });

  it("pagamento pendente/rejeitado mantém PENDENTE e NÃO envia e-mail (RN09)", async () => {
    const { order } = await newOrder();
    payments.set("2001", pay(order, { id: "2001", status: "pending" }));
    payments.set("2002", pay(order, { id: "2002", status: "rejected" }));

    await processPaymentNotification("2001");
    await processPaymentNotification("2002");

    expect((await getOrderByPublicId(order.public_id))?.status).toBe("PENDENTE");
    expect(sentMails).toHaveLength(0);
  });

  it("pagamento cancelado: PENDENTE -> CANCELADO", async () => {
    const { order } = await newOrder();
    payments.set("3001", pay(order, { id: "3001", status: "cancelled" }));
    await processPaymentNotification("3001");
    expect((await getOrderByPublicId(order.public_id))?.status).toBe("CANCELADO");
    expect(sentMails).toHaveLength(0);
  });

  it("recusa pagamento com valor diferente do pedido (RN08)", async () => {
    const { order } = await newOrder();
    payments.set("4001", pay(order, { id: "4001", amountCents: order.amount_cents + 1 }));

    const result = await processPaymentNotification("4001");
    expect(result).toMatchObject({ result: "ignored", reason: "amount_mismatch" });
    expect((await getOrderByPublicId(order.public_id))?.status).toBe("PENDENTE");
    expect(sentMails).toHaveLength(0);
  });

  it("ignora pagamento inexistente no Mercado Pago ou sem pedido", async () => {
    expect(await processPaymentNotification("999")).toMatchObject({ result: "ignored", reason: "payment_not_found" });
    payments.set("5001", { id: "5001", status: "approved", amountCents: 100, externalReference: "00000000-0000-0000-0000-000000000000" });
    expect(await processPaymentNotification("5001")).toMatchObject({ result: "ignored", reason: "order_not_found" });
  });

  it("se o e-mail falhar, o webhook falha (MP reenviará) e na nova tentativa o e-mail sai uma vez", async () => {
    const { order } = await newOrder();
    payments.set("1001", pay(order));

    failMail = true;
    await expect(processPaymentNotification("1001")).rejects.toThrow();
    expect((await getOrderByPublicId(order.public_id))?.status).toBe("PAGO");
    expect(sentMails).toHaveLength(0);

    failMail = false;
    const retry = await processPaymentNotification("1001");
    expect(retry.result).toBe("processed");
    expect(sentMails).toHaveLength(1);

    expect((await processPaymentNotification("1001")).result).toBe("duplicate");
    expect(sentMails).toHaveLength(1);
  });
});

describe("assinatura do webhook (x-signature)", () => {
  const secret = "segredo-do-webhook";
  const sign = (dataId: string, requestId: string, ts: string) =>
    createHmac("sha256", secret).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest("hex");

  it("aceita assinatura válida e rejeita adulterada", () => {
    const header = `ts=1700000000,v1=${sign("abc123", "req-1", "1700000000")}`;
    expect(verifyMercadoPagoSignature({ secret, signatureHeader: header, requestId: "req-1", dataId: "abc123" })).toBe(true);
    expect(verifyMercadoPagoSignature({ secret, signatureHeader: header, requestId: "req-1", dataId: "outro" })).toBe(false);
    expect(verifyMercadoPagoSignature({ secret: "errado", signatureHeader: header, requestId: "req-1", dataId: "abc123" })).toBe(false);
    expect(verifyMercadoPagoSignature({ secret, signatureHeader: null, requestId: "req-1", dataId: "abc123" })).toBe(false);
  });
});
