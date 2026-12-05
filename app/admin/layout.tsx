import type { Metadata } from "next";
import "@/app/admin/admin.css";

export const metadata: Metadata = { title: "Painel | Personalize", robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
