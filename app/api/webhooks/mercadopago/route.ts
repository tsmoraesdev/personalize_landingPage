import { env } from "@/backend/config/env";
import { apiHandler, errorResponse } from "@/backend/infra/http";
import { logger } from "@/backend/infra/logger";
import { verifyMercadoPagoSignature } from "@/backend/integrations/mercadopago";
import { processPaymentNotification } from "@/backend/services/payments";

export const dynamic = "force-dynamic";

/**
 * POST /api/webhooks/mercadopago — notificações de pagamento (RF18).
 *
 * 1. valida a assinatura (x-signature) quando MP_WEBHOOK_SECRET está configurado;
 * 2. ignora tipos que não são "payment";
 * 3. consulta o pagamento na API do Mercado Pago e só então atualiza o pedido (RN06);
 * 4. responde 200 para notificações repetidas (RN07) e 500 em falha transitória (o MP reenvia).
 */
export const POST = apiHandler("webhooks.mercadopago", async (request) => {
  const url = new URL(request.url);
  let body: { type?: string; topic?: string; action?: string; data?: { id?: string | number } } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    // alguns avisos (IPN antigo) vêm apenas na query string
  }

  const type = body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? body.topic;
  const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");

  const secret = env.mpWebhookSecret;
  if (secret) {
    const valid = verifyMercadoPagoSignature({
      secret,
      signatureHeader: request.headers.get("x-signature"),
      requestId: request.headers.get("x-request-id"),
      dataId: url.searchParams.get("data.id") ?? (body.data?.id != null ? String(body.data.id) : null),
    });
    if (!valid) {
      await logger.warn("webhook.invalid_signature", "Assinatura do webhook inválida", { type, dataId });
      return errorResponse(401, "INVALID_SIGNATURE", "Assinatura inválida.");
    }
  } else if (env.isProd) {
    await logger.warn("webhook.no_secret", "MP_WEBHOOK_SECRET não configurado: assinatura não verificada (o pagamento é sempre revalidado na API)");
  }

  if (type !== "payment" || !dataId) {
    return Response.json({ received: true, result: "ignored", reason: "not_a_payment" });
  }

  const outcome = await processPaymentNotification(dataId, body);
  return Response.json({ received: true, ...outcome });
});
