import { AppError } from "@/backend/infra/errors";
import { apiHandler, requireAdmin } from "@/backend/infra/http";
import { orderNumber } from "@/shared/format";
import { toCsv } from "@/backend/services/admin";
import { listLeads } from "@/backend/services/leads";
import { listOrders } from "@/backend/services/orders";

export const dynamic = "force-dynamic";

/** GET /api/admin/export?type=leads|orders — CSV para planilhas (somente administrador). */
export const GET = apiHandler("admin.export", async (request) => {
  await requireAdmin();
  const type = new URL(request.url).searchParams.get("type");

  let csv: string;
  if (type === "leads") {
    const leads = await listLeads(5000);
    csv = toCsv(
      ["id", "nome", "email", "whatsapp", "email_verificado", "cadastrado_em"],
      leads.map((l) => [l.id, l.name, l.email, l.whatsapp, l.email_verified ? "sim" : "nao", l.created_at]),
    );
  } else if (type === "orders") {
    const orders = await listOrders(5000);
    csv = toCsv(
      ["pedido", "produto", "valor_reais", "status", "cliente", "email", "whatsapp", "criado_em", "pago_em"],
      orders.map((o) => [
        orderNumber(o.id),
        o.product_name,
        (o.amount_cents / 100).toFixed(2),
        o.status,
        o.lead_name,
        o.lead_email,
        o.lead_whatsapp,
        o.created_at,
        o.paid_at ?? "",
      ]),
    );
  } else {
    throw new AppError(400, "VALIDATION_ERROR", "Use type=leads ou type=orders.");
  }

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
});
