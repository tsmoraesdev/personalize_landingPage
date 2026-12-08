import { AppError } from "@/backend/infra/errors";
import { apiHandler, readJson, requireLeadSession } from "@/backend/infra/http";
import { clientIp, rateLimit } from "@/backend/infra/rate-limit";
import { orderNumber } from "@/shared/format";
import { createPixCheckout } from "@/backend/services/pix";
import type { CartItemInput } from "@/backend/services/orders";

export const dynamic = "force-dynamic";

/**
 * POST /api/payments/pix — gera o QR Code Pix do carrinho.
 * Corpo: { items: [{ productSlug, quantity }], cpf }. Valor e cliente são decididos pelo servidor (RN01, RN08).
 */
export const POST = apiHandler("payments.pix", async (request) => {
  rateLimit(`pix:${clientIp(request)}`, 15, 10 * 60_000);
  const leadId = await requireLeadSession();

  const body = (await readJson(request)) as { items?: unknown; cpf?: unknown };
  if (!Array.isArray(body?.items) || body.items.length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "Seu carrinho está vazio.");
  }
  const cart: CartItemInput[] = body.items.map((i) => {
    const it = (i ?? {}) as { productSlug?: unknown; quantity?: unknown };
    return {
      productSlug: typeof it.productSlug === "string" ? it.productSlug : "",
      quantity: typeof it.quantity === "number" ? it.quantity : 1,
    };
  });

  const { order, pix } = await createPixCheckout(leadId, cart, typeof body.cpf === "string" ? body.cpf : "");
  return Response.json({
    order: { id: order.public_id, number: orderNumber(order.id), status: order.status, amountCents: order.amount_cents },
    pix,
  });
});
