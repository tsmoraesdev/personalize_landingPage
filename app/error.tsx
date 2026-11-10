"use client";

import Link from "next/link";
import { useEffect } from "react";

// RNF05: o usuário vê uma mensagem amigável; detalhes técnicos ficam só nos logs do servidor.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error.digest ?? "client error");
  }, [error]);

  return (
    <main className="order-page">
      <section className="order-card">
        <div className="order-icon is-error">!</div>
        <h1>Algo deu errado</h1>
        <p>Tivemos um problema inesperado. Tente novamente em instantes.</p>
        <div className="order-actions">
          <button className="button button-accent" onClick={reset}>
            Tentar de novo <span>↻</span>
          </button>
          <Link className="link-button" href="/">
            Voltar ao site
          </Link>
        </div>
      </section>
    </main>
  );
}
