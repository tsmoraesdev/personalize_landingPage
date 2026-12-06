"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/frontend/lib/api-client";

export default function AdminLogin() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    try {
      await api("/api/admin/login", { body: { password } });
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível entrar.");
      setBusy(false);
    }
  }

  return (
    <main className="adm-login">
      <h1>Painel Personalize</h1>
      <p className="sub">Acesso restrito ao administrador.</p>
      <form onSubmit={submit}>
        <input name="password" type="password" placeholder="Senha" autoComplete="current-password" required autoFocus />
        <p className="adm-err" role="alert">{error}</p>
        <button className="adm-btn" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}
