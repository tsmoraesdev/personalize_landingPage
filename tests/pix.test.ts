import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { products } from "@/shared/catalog";
import { getOrderByPublicId } from "@/backend/services/orders";
import { createPixCheckout } from "@/backend/services/pix";
import { setGatewayForTests, type PaymentGateway, type PixInput } from "@/backend/integrations/mercadopago";
import { sendOtp, verifyOtp } from "@/backend/services/otp";
import { normalizeCpf } from "@/shared/validation";
import { closeDb, createLead, installFakeMailer, lastOtpCode, resetDb } from "@/tests/helpers";

const VALID_CPF = "529.982.247-25";
const calls: PixInput[] = [];
let fail = false;

const gateway: PaymentGateway = {
  async createPreference() {
    throw new Error("não usado");
  },
  async createPixPayment(input) {
    calls.push(input);
    if (fail) throw new Error("mp down");
    return { paymentId: "123", qrCode: "000201pixcopiaecola", qrCodeBase64: "aGVsbG8=" };
  },
  async getPayment() {
    return null;
  },
};

beforeEach(async () => {
  await resetDb();
  installFakeMailer();
  calls.length = 0;
  fail = false;
  setGatewayForTests(gateway);
});
afterAll(closeDb);

const cart = [{ productSlug: products[0].slug, quantity: 2 }];

async function verifiedLead() {
  const lead = await createLead();
  await sendOtp(lead.id);
  await verifyOtp(lead.id, lastOtpCode());
  return lead;
}

describe("normalizeCpf", () => {
  it("aceita CPF válido com ou sem máscara", () => {
    expect(normalizeCpf(VALID_CPF)).toBe("52998224725");
    expect(normalizeCpf("52998224725")).toBe("52998224725");
  });
  it("rejeita dígito errado, repetidos e tamanho errado", () => {
    expect(normalizeCpf("529.982.247-26")).toBeNull();
    expect(normalizeCpf("111.111.111-11")).toBeNull();
    expect(normalizeCpf("123")).toBeNull();
  });
});

describe("Pix", () => {
  it("gera o Pix com o valor do catálogo e deixa o pedido PENDENTE", async () => {
    const lead = await verifiedLead();
    const { order, pix } = await createPixCheckout(lead.id, cart, VALID_CPF);
    expect(order.amount_cents).toBe(products[0].priceCents * 2);
    expect(order.status).toBe("PENDENTE");
    expect(pix.qrCode).toBe("000201pixcopiaecola");
    expect(calls[0].amountCents).toBe(order.amount_cents);
    expect(calls[0].payerCpf).toBe("52998224725");
    expect(calls[0].orderPublicId).toBe(order.public_id);
  });

  it("repetir o pedido reaproveita o mesmo pedido", async () => {
    const lead = await verifiedLead();
    const a = await createPixCheckout(lead.id, cart, VALID_CPF);
    const b = await createPixCheckout(lead.id, cart, VALID_CPF);
    expect(b.order.public_id).toBe(a.order.public_id);
  });

  it("exige e-mail verificado", async () => {
    const lead = await createLead();
    await expect(createPixCheckout(lead.id, cart, VALID_CPF)).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
  });

  it("rejeita CPF inválido sem criar pedido", async () => {
    const lead = await verifiedLead();
    await expect(createPixCheckout(lead.id, cart, "111.111.111-11")).rejects.toMatchObject({ status: 400 });
    expect(calls).toHaveLength(0);
  });

  it("cancela o pedido novo se o Mercado Pago falhar", async () => {
    const lead = await verifiedLead();
    fail = true;
    await expect(createPixCheckout(lead.id, cart, VALID_CPF)).rejects.toMatchObject({ status: 502 });
    const publicId = calls[0].orderPublicId;
    expect((await getOrderByPublicId(publicId))?.status).toBe("CANCELADO");
  });
});
