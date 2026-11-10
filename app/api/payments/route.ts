import { AppError } from "@/app/lib/errors";
import { apiHandler, readJson, requireLeadSession } from "@/app/lib/http";
import { clientIp, rateLimit } from "@/app/lib/rate-limit";
import { orderNumber } from "@/app/lib/config";
import { createCheckout } from "@/app/lib/services/orders";

export const dynamic = "force-dynamic";

/**
 * POST /api/payments — cria o pedido e devolve o link de pagamento do Mercado Pago.
 * Só o produto é informado: valor, cliente e verificação de e-mail são decididos pelo servidor (RN01, RN08).
 */
export const POST = apiHandler("payments.create", async (request) => {
  rateLimit(`payments:${clientIp(request)}`, 20, 10 * 60_000);
  const leadId = await requireLeadSession();

  const body = (await readJson(request)) as { productSlug?: unknown };
  if (typeof body?.productSlug !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "Informe o produto.", { fields: { productSlug: "Informe o produto." } });
  }

  const { order, initPoint } = await createCheckout(leadId, body.productSlug);
  return Response.json({
    order: { id: order.public_id, number: orderNumber(order.id), status: order.status, amountCents: order.amount_cents },
    initPoint,
  });
});
