import { AppError } from "@/backend/infra/errors";
import { apiHandler } from "@/backend/infra/http";
import { orderNumber } from "@/shared/format";
import { getLeadSession, isAdmin } from "@/backend/infra/session";
import { getLeadById } from "@/backend/services/leads";
import { getOrderByPublicId, getOrderItems } from "@/backend/services/orders";
import { buildReceiptPdf } from "@/backend/integrations/pdf";

export const dynamic = "force-dynamic";

/** GET /api/orders/{id}/receipt — comprovante em PDF (somente pedidos PAGO; dono do pedido ou admin). */
export const GET = apiHandler<{ params: Promise<{ publicId: string }> }>("orders.receipt", async (_request, { params }) => {
  const { publicId } = await params;
  const order = await getOrderByPublicId(publicId);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Pedido não encontrado.");

  const leadId = await getLeadSession();
  if (leadId !== order.lead_id && !(await isAdmin())) {
    throw new AppError(403, "FORBIDDEN", "Você não tem acesso a este comprovante.");
  }
  if (order.status !== "PAGO") {
    throw new AppError(409, "ORDER_NOT_PAID", "O comprovante fica disponível depois da confirmação do pagamento.");
  }

  const lead = await getLeadById(order.lead_id);
  if (!lead) throw new AppError(404, "ORDER_NOT_FOUND", "Pedido não encontrado.");
  const pdf = await buildReceiptPdf(order, lead, await getOrderItems(order.id));

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="comprovante-${orderNumber(order.id)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
});
