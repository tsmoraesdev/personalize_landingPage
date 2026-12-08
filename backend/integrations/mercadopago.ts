import { createHmac, timingSafeEqual } from "node:crypto";
import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { AppError } from "@/backend/infra/errors";
import { env } from "@/backend/config/env";

export type MpPayment = {
  id: string;
  status: string; // approved | pending | in_process | rejected | cancelled | refunded | charged_back | ...
  statusDetail?: string;
  amountCents: number;
  currency?: string;
  externalReference?: string;
  paymentMethod?: string;
};

export type PreferenceItem = { id: string; title: string; quantity: number; unitPriceCents: number };

export type PreferenceInput = {
  orderPublicId: string;
  /** resumo do pedido */
  title: string;
  /** total do pedido, em centavos */
  amountCents: number;
  /** itens do carrinho (cada um vira uma linha no checkout do Mercado Pago) */
  items: PreferenceItem[];
  payerName: string;
  payerEmail: string;
};

export type PixInput = {
  orderPublicId: string;
  amountCents: number;
  description: string;
  payerEmail: string;
  payerFirstName: string;
  payerLastName: string;
  /** CPF só com dígitos: vai direto ao Mercado Pago e nunca é guardado nem registrado em log. */
  payerCpf: string;
  expiresAt: Date;
};

export type PixResult = {
  paymentId: string;
  /** código "copia e cola" */
  qrCode: string;
  /** imagem PNG do QR Code, em base64 */
  qrCodeBase64: string;
};

export interface PaymentGateway {
  createPreference(input: PreferenceInput): Promise<{ id: string; initPoint: string }>;
  /** Cria um pagamento Pix e devolve o QR Code. Repetir a chamada para o mesmo pedido devolve o mesmo Pix (idempotência). */
  createPixPayment(input: PixInput): Promise<PixResult>;
  /** Consulta o pagamento direto na API do Mercado Pago (fonte da verdade — RF17/RF18). null = não existe. */
  getPayment(id: string): Promise<MpPayment | null>;
}

let override: PaymentGateway | null = null;
export function setGatewayForTests(gateway: PaymentGateway | null) {
  override = gateway;
}

function client(): MercadoPagoConfig {
  const token = env.mpAccessToken;
  if (!token) throw new AppError(503, "PAYMENTS_NOT_CONFIGURED", "O pagamento online está indisponível no momento.");
  return new MercadoPagoConfig({ accessToken: token, options: { timeout: 10_000 } });
}

const realGateway: PaymentGateway = {
  async createPreference(input) {
    const appUrl = env.appUrl;
    const backUrl = `${appUrl}/pedido/${input.orderPublicId}`;
    const isHttps = appUrl.startsWith("https://");

    const pref = await new Preference(client()).create({
      body: {
        items: input.items.map((it) => ({
          id: it.id,
          title: it.title,
          quantity: it.quantity,
          currency_id: "BRL",
          unit_price: it.unitPriceCents / 100,
        })),
        payer: { name: input.payerName, email: input.payerEmail },
        external_reference: input.orderPublicId,
        back_urls: { success: backUrl, pending: backUrl, failure: backUrl },
        // O Mercado Pago só aceita auto_return com back_urls públicas (https).
        ...(isHttps ? { auto_return: "approved" } : {}),
        // O webhook só funciona com URL pública; em localhost use um túnel (ngrok/cloudflared).
        ...(isHttps ? { notification_url: `${appUrl}/api/webhooks/mercadopago` } : {}),
        statement_descriptor: "PERSONALIZE",
      },
    });

    const initPoint = pref.init_point;
    if (!pref.id || !initPoint) throw new Error("Resposta inválida do Mercado Pago (sem init_point)");
    return { id: pref.id, initPoint };
  },

  async createPixPayment(input) {
    const appUrl = env.appUrl;
    const isHttps = appUrl.startsWith("https://");
    const payment = await new Payment(client()).create({
      body: {
        transaction_amount: input.amountCents / 100,
        description: input.description,
        payment_method_id: "pix",
        external_reference: input.orderPublicId,
        // formato ISO 8601 com deslocamento, como pede o Mercado Pago
        date_of_expiration: input.expiresAt.toISOString().replace("Z", "+00:00"),
        payer: {
          email: input.payerEmail,
          first_name: input.payerFirstName,
          last_name: input.payerLastName,
          identification: { type: "CPF", number: input.payerCpf },
        },
        // O webhook só funciona com URL pública (https).
        ...(isHttps ? { notification_url: `${appUrl}/api/webhooks/mercadopago` } : {}),
      },
      // Mesma chave para o mesmo pedido: se o cliente repetir o pedido, o Mercado Pago devolve o mesmo Pix.
      requestOptions: { idempotencyKey: `pix-${input.orderPublicId}` },
    });

    const data = payment.point_of_interaction?.transaction_data;
    if (!payment.id || !data?.qr_code || !data?.qr_code_base64) {
      throw new Error("Resposta inválida do Mercado Pago (sem QR Code Pix)");
    }
    return { paymentId: String(payment.id), qrCode: data.qr_code, qrCodeBase64: data.qr_code_base64 };
  },

  async getPayment(id) {
    try {
      const p = await new Payment(client()).get({ id });
      return {
        id: String(p.id ?? id),
        status: String(p.status ?? "unknown"),
        statusDetail: p.status_detail ?? undefined,
        amountCents: Math.round(Number(p.transaction_amount ?? 0) * 100),
        currency: p.currency_id ?? undefined,
        externalReference: p.external_reference ?? undefined,
        paymentMethod: p.payment_method_id ?? undefined,
      };
    } catch (err) {
      const status = (err as { status?: number; cause?: { status?: number } })?.status;
      if (status === 404) return null;
      throw err;
    }
  },
};

export function getGateway(): PaymentGateway {
  return override ?? realGateway;
}

/**
 * Valida o cabeçalho x-signature das notificações do Mercado Pago:
 * HMAC-SHA256 de "id:{data.id};request-id:{x-request-id};ts:{ts};" com a chave secreta do webhook.
 */
export function verifyMercadoPagoSignature(params: {
  secret: string;
  signatureHeader: string | null;
  requestId: string | null;
  dataId: string | null;
}): boolean {
  const { secret, signatureHeader, requestId, dataId } = params;
  if (!signatureHeader || !dataId) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((p) => {
      const [k, ...v] = p.trim().split("=");
      return [k, v.join("=")];
    }),
  ) as Record<string, string | undefined>;
  const { ts, v1 } = parts;
  if (!ts || !v1) return false;

  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `id:${id};${requestId ? `request-id:${requestId};` : ""}ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
