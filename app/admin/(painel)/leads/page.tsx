import { formatDateTime } from "@/shared/format";
import { listLeads } from "@/backend/services/leads";

export const dynamic = "force-dynamic";

export default async function Leads() {
  const leads = await listLeads(500);
  return (
    <>
      <h1>Leads</h1>
      <p className="sub">{leads.length} lead(s). <a href="/api/admin/export?type=leads">Baixar CSV</a></p>
      <div className="adm-table-wrap">
        {leads.length === 0 ? <p className="adm-empty">Nenhum lead ainda.</p> : (
          <table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>WhatsApp</th><th>E-mail verificado</th><th>Cadastro</th></tr></thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id}>
                  <td>{l.name}</td><td>{l.email}</td><td>{l.whatsapp}</td>
                  <td><span className={`adm-badge ${l.email_verified ? "PAGO" : "PENDENTE"}`}>{l.email_verified ? "sim" : "não"}</span></td>
                  <td>{formatDateTime(l.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
