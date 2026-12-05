import { AppError } from "@/backend/infra/errors";
import { apiHandler } from "@/backend/infra/http";
import { orderNumber } from "@/shared/format";
import { clientIp, rateLimit } from "@/backend/infra/rate-limit";
import { getOrderByPublicId, getOrderItems } from "@/backend/services/orders";

export const dynamic = "force-dynamic";

/**
 * GET /api/orders/{id} — situação do pedido (usada pela página de retorno do pagamento).
 * O id é um UUID aleatório (funciona como "capacidade"); a resposta não contém dados pessoais.
 */
export const GET = apiHandler<{ params: Promise<{ publicId: string }> }>("orders.get", async (request, { params }) => {
  rateLimit(`order-status:${clientIp(request)}`, 120, 10 * 60_000);
  const { publicId } = await params;
  const order = await getOrderByPublicId(publicId);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Pedido não encontrado.");

  const items = await getOrderItems(order.id);

  return Response.json({
    order: {
      id: order.public_id,
      number: orderNumber(order.id),
      product: order.product_name,
      items: items.map((i) => ({ name: i.product_name, quantity: i.quantity, unitPriceCents: i.unit_price_cents })),
      amountCents: order.amount_cents,
      status: order.status,
      createdAt: order.created_at,
      paidAt: order.paid_at,
    },
  });
});
