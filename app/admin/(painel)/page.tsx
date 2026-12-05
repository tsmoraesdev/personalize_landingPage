import { formatPrice } from "@/shared/format";
import { getDashboardStats } from "@/backend/services/admin";
import { BarChart, Funnel } from "@/frontend/features/admin/Charts";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const s = await getDashboardStats(30);
  const t = s.totals;
  const kpis: [string, string][] = [
    ["Leads", String(t.leads)],
    ["E-mails verificados", String(t.leadsVerified)],
    ["Pedidos", String(t.orders)],
    ["Pedidos pagos", String(t.ordersPaid)],
    ["Receita", formatPrice(t.revenueCents)],
    ["Ticket médio", formatPrice(t.averageTicketCents)],
    ["Conversão (lead→pago)", `${t.conversionPct}%`],
    ["Erros nas últimas 24h", String(s.errors24h)],
  ];
  return (
    <>
      <h1>Dashboard</h1>
      <p className="sub">Últimos 30 dias (horário de Manaus).</p>
      <div className="adm-actions">
        <a className="adm-btn ghost" href="/api/admin/export?type=orders">Exportar pedidos (CSV)</a>
        <a className="adm-btn ghost" href="/api/admin/export?type=leads">Exportar leads (CSV)</a>
      </div>
      <div className="adm-kpis">
        {kpis.map(([k, v]) => (
          <div className="adm-kpi" key={k}><span>{k}</span><strong>{v}</strong></div>
        ))}
      </div>
      <div className="adm-grid">
        <div className="adm-card"><h2>Funil de conversão</h2><Funnel steps={s.funnel} /></div>
        <div className="adm-card">
          <h2>Pedidos por situação</h2>
          <Funnel steps={[
            { label: "Pagos", value: t.ordersPaid },
            { label: "Pendentes", value: t.ordersPending },
            { label: "Cancelados", value: t.ordersCancelled },
          ]} />
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-card"><h2>Leads por dia</h2><BarChart points={s.daily} pick={(p) => p.leads} color="#74e6ff" /></div>
        <div className="adm-card"><h2>Pedidos criados por dia</h2><BarChart points={s.daily} pick={(p) => p.orders} /></div>
        <div className="adm-card"><h2>Receita por dia</h2><BarChart points={s.daily} pick={(p) => p.revenueCents} color="#5ee2a0" format={(n) => `R$${Math.round(n / 100)}`} /></div>
        <div className="adm-card">
          <h2>Vendas por produto</h2>
          {s.byProduct.length === 0 ? <p className="adm-empty">Nenhuma venda paga ainda.</p> : (
            <Funnel steps={s.byProduct.map((p) => ({ label: p.product, value: p.paid }))} />
          )}
        </div>
      </div>
    </>
  );
}
