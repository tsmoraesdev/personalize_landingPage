import { apiHandler, requireAdmin } from "@/backend/infra/http";
import { orderNumber } from "@/shared/format";
import { listOrders } from "@/backend/services/orders";

export const dynamic = "force-dynamic";

/** GET /api/orders — pedidos (somente administrador). */
export const GET = apiHandler("orders.list", async () => {
  await requireAdmin();
  const orders = await listOrders();
  return Response.json({
    orders: orders.map((o) => ({
      id: o.public_id,
      number: orderNumber(o.id),
      product: o.product_name,
      amountCents: o.amount_cents,
      status: o.status,
      customer: { name: o.lead_name, email: o.lead_email, whatsapp: o.lead_whatsapp },
      createdAt: o.created_at,
      paidAt: o.paid_at,
    })),
  });
});
