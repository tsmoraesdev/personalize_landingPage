import Link from "next/link";
import { formatDateTime, formatPrice, orderNumber } from "@/shared/format";
import { listOrders } from "@/backend/services/orders";

export const dynamic = "force-dynamic";
const FILTERS = ["TODOS", "PENDENTE", "PAGO", "CANCELADO"] as const;

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const current = FILTERS.find((f) => f === status) ?? "TODOS";
  const all = await listOrders(500);
  const rows = current === "TODOS" ? all : all.filter((o) => o.status === current);
  return (
    <>
      <h1>Pedidos</h1>
      <p className="sub">{rows.length} pedido(s). <a href="/api/admin/export?type=orders">Baixar CSV</a></p>
      <div className="adm-filters">
        {FILTERS.map((f) => (
          <Link key={f} href={f === "TODOS" ? "/admin/pedidos" : `/admin/pedidos?status=${f}`} aria-current={f === current}>{f === "TODOS" ? "Todos" : f}</Link>
        ))}
      </div>
      <div className="adm-table-wrap">
        {rows.length === 0 ? <p className="adm-empty">Nenhum pedido.</p> : (
          <table>
            <thead><tr><th>Pedido</th><th>Cliente</th><th>Produto</th><th>Valor</th><th>Status</th><th>Criado em</th><th>Pago em</th><th>E-mail enviado</th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>{orderNumber(o.id)}</td>
                  <td>{o.lead_name}<br /><small>{o.lead_email}</small></td>
                  <td>{o.product_name}</td>
                  <td>{formatPrice(o.amount_cents)}</td>
                  <td><span className={`adm-badge ${o.status}`}>{o.status}</span></td>
                  <td>{formatDateTime(o.created_at)}</td>
                  <td>{formatDateTime(o.paid_at)}</td>
                  <td>{o.confirmation_email_sent_at ? "sim" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
