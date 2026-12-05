import { AppError } from "@/backend/infra/errors";
import { apiHandler, readJson, requireLeadSession } from "@/backend/infra/http";
import { clientIp, rateLimit } from "@/backend/infra/rate-limit";
import { orderNumber } from "@/shared/format";
import { createCheckout, type CartItemInput } from "@/backend/services/orders";

export const dynamic = "force-dynamic";

/**
 * POST /api/payments — cria o pedido e devolve o link de pagamento do Mercado Pago.
 * Só produtos e quantidades são informados: valor, cliente e verificação de e-mail são decididos pelo servidor (RN01, RN08).
 */
export const POST = apiHandler("payments.create", async (request) => {
  rateLimit(`payments:${clientIp(request)}`, 20, 10 * 60_000);
  const leadId = await requireLeadSession();

  // { items: [{ productSlug, quantity }] }  (carrinho)  — ou { productSlug } para um único produto
  const body = (await readJson(request)) as { items?: unknown; productSlug?: unknown };
  let cart: CartItemInput[];
  if (Array.isArray(body?.items)) {
    cart = body.items.map((i) => {
      const it = (i ?? {}) as { productSlug?: unknown; quantity?: unknown };
      return {
        productSlug: typeof it.productSlug === "string" ? it.productSlug : "",
        quantity: typeof it.quantity === "number" ? it.quantity : 1,
      };
    });
  } else if (typeof body?.productSlug === "string") {
    cart = [{ productSlug: body.productSlug, quantity: 1 }];
  } else {
    throw new AppError(400, "VALIDATION_ERROR", "Seu carrinho está vazio.");
  }

  const { order, initPoint } = await createCheckout(leadId, cart);
  return Response.json({
    order: { id: order.public_id, number: orderNumber(order.id), status: order.status, amountCents: order.amount_cents },
    initPoint,
  });
});
