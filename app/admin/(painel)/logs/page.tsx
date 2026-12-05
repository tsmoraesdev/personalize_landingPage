import Link from "next/link";
import { formatDateTime } from "@/shared/format";
import { listRecentLogs } from "@/backend/services/admin";

export const dynamic = "force-dynamic";
const LEVELS = ["", "error", "warn", "info"] as const;

export default async function Logs({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level } = await searchParams;
  const current = LEVELS.find((l) => l === (level ?? "")) ?? "";
  const logs = await listRecentLogs(150, current || undefined);
  return (
    <>
      <h1>Logs</h1>
      <p className="sub">Eventos e erros registrados (últimos 150). Os logs também podem ser exportados para o Google Drive.</p>
      <div className="adm-filters">
        {LEVELS.map((l) => (
          <Link key={l || "all"} href={l ? `/admin/logs?level=${l}` : "/admin/logs"} aria-current={l === current}>{l || "todos"}</Link>
        ))}
      </div>
      <div className="adm-table-wrap">
        {logs.length === 0 ? <p className="adm-empty">Sem registros.</p> : (
          <table>
            <thead><tr><th>Quando</th><th>Nível</th><th>Evento</th><th>Mensagem</th></tr></thead>
            <tbody>
              {logs.map((r) => (
                <tr key={r.id}><td>{formatDateTime(r.created_at)}</td><td><span className={`adm-badge ${r.level}`}>{r.level}</span></td><td>{r.event}</td><td style={{ whiteSpace: "normal" }}>{r.message}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
