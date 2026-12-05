import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/backend/infra/session";
import LogoutButton from "@/frontend/features/admin/LogoutButton";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");
  return (
    <>
      <header className="adm-top">
        <nav aria-label="Painel">
          <Link href="/admin">Dashboard</Link>
          <Link href="/admin/pedidos">Pedidos</Link>
          <Link href="/admin/leads">Leads</Link>
          <Link href="/admin/logs">Logs</Link>
        </nav>
        <LogoutButton />
      </header>
      <div className="adm-main">{children}</div>
    </>
  );
}
