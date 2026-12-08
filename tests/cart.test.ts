import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "@/backend/infra/db";
import { products } from "@/shared/catalog";
import { buildCart, createCheckout, getOrderByPublicId, getOrderItems } from "@/backend/services/orders";
import { processPaymentNotification } from "@/backend/services/payments";
import { setGatewayForTests, type MpPayment, type PaymentGateway, type PreferenceInput } from "@/backend/integrations/mercadopago";
import { sendOtp, verifyOtp } from "@/backend/services/otp";
import { closeDb, createLead, installFakeMailer, lastOtpCode, resetDb, sentMails } from "@/tests/helpers";

const [a, b] = products;
const payments = new Map<string, MpPayment>();
let lastPreference: PreferenceInput | null = null;
let calls = 0;

const gateway: PaymentGateway = {
  async createPreference(input) {
    calls++;
    lastPreference = input;
    return { id: `pref-${calls}`, initPoint: `https://mp.test/checkout/${input.orderPublicId}` };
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
  installFakeMailer();
  payments.clear();
  calls = 0;
  lastPreference = null;
  setGatewayForTests(gateway);
});
afterAll(closeDb);

async function verifiedLead() {
  const lead = await createLead();
  await sendOtp(lead.id);
  await verifyOtp(lead.id, lastOtpCode());
  sentMails.length = 0;
  return lead;
}

describe("carrinho (validação e preço no servidor)", () => {
  it("soma o total com os preços do catálogo e junta slugs repetidos", () => {
    const cart = buildCart([
      { productSlug: a.slug, quantity: 2 },
      { productSlug: b.slug, quantity: 1 },
      { productSlug: a.slug, quantity: 1 },
    ]);
    expect(cart.lines).toHaveLength(2);
    expect(cart.lines.find((l) => l.slug === a.slug)?.quantity).toBe(3);
    expect(cart.totalCents).toBe(a.priceCents * 3 + b.priceCents);
  });

  it("rejeita carrinho vazio, quantidade inválida e produto inexistente", () => {
    expect(() => buildCart([])).toThrow(/vazio/i);
    expect(() => buildCart([{ productSlug: a.slug, quantity: 0 }])).toThrow(/Quantidade/);
    expect(() => buildCart([{ productSlug: a.slug, quantity: 11 }])).toThrow(/Quantidade/);
    expect(() => buildCart([{ productSlug: a.slug, quantity: 1.5 }])).toThrow(/Quantidade/);
    expect(() => buildCart([{ productSlug: "nao-existe", quantity: 1 }])).toThrow(/não foi encontrado/);
  });
});

describe("pedido com vários itens", () => {
  it("grava os itens, o total do servidor e envia todos ao Mercado Pago", async () => {
    const lead = await verifiedLead();
    const { order } = await createCheckout(lead.id, [
      { productSlug: a.slug, quantity: 2 },
      { productSlug: b.slug, quantity: 1 },
    ]);

    expect(order.amount_cents).toBe(a.priceCents * 2 + b.priceCents);
    const items = await getOrderItems(order.id);
    expect(items).toHaveLength(2);
    expect(items.reduce((n, i) => n + i.quantity, 0)).toBe(3);
    expect(order.product_name).toContain("3 itens");

    expect(lastPreference?.items).toHaveLength(2);
    expect(lastPreference?.amountCents).toBe(order.amount_cents);
  });

  it("bloqueia o pagamento do carrinho sem e-mail verificado (RN01)", async () => {
    const lead = await createLead();
    await expect(createCheckout(lead.id, [{ productSlug: a.slug, quantity: 1 }])).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
    expect(await query("SELECT id FROM orders")).toHaveLength(0);
  });

  it("o mesmo carrinho reaproveita o pedido pendente; outro carrinho cria um novo", async () => {
    const lead = await verifiedLead();
    const first = await createCheckout(lead.id, [{ productSlug: a.slug, quantity: 2 }]);
    const again = await createCheckout(lead.id, [{ productSlug: a.slug, quantity: 2 }]);
    expect(again.reused).toBe(true);
    expect(again.order.id).toBe(first.order.id);

    const other = await createCheckout(lead.id, [{ productSlug: a.slug, quantity: 3 }]);
    expect(other.reused).toBe(false);
    expect(other.order.id).not.toBe(first.order.id);
  });

  it("webhook aprova pelo TOTAL do carrinho e o e-mail/PDF listam todos os itens", async () => {
    const lead = await verifiedLead();
    const { order } = await createCheckout(lead.id, [
      { productSlug: a.slug, quantity: 2 },
      { productSlug: b.slug, quantity: 1 },
    ]);
    payments.set("9001", {
      id: "9001",
      status: "approved",
      amountCents: order.amount_cents,
      currency: "BRL",
      externalReference: order.public_id,
      paymentMethod: "pix",
    });

    await processPaymentNotification("9001");
    expect((await getOrderByPublicId(order.public_id))?.status).toBe("PAGO");
    expect(sentMails).toHaveLength(1);
    expect(sentMails[0].text).toContain(`2x ${a.name}`);
    expect(sentMails[0].text).toContain(`1x ${b.name}`);
    expect(sentMails[0].attachments?.[0].content.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("pagamento com valor de UM item (menor que o total do carrinho) é recusado (RN08)", async () => {
    const lead = await verifiedLead();
    const { order } = await createCheckout(lead.id, [{ productSlug: a.slug, quantity: 3 }]);
    payments.set("9002", {
      id: "9002",
      status: "approved",
      amountCents: a.priceCents,
      currency: "BRL",
      externalReference: order.public_id,
    });
    await processPaymentNotification("9002");
    expect((await getOrderByPublicId(order.public_id))?.status).toBe("PENDENTE");
    expect(sentMails).toHaveLength(0);
  });
});
