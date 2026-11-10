"use client";

// Último recurso: erro no layout raiz. Precisa renderizar <html> e <body> próprios.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, background: "#090914", color: "#f7f4ff", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", textAlign: "center", padding: 24 }}>
        <div>
          <h1 style={{ fontWeight: 500 }}>Algo deu errado</h1>
          <p style={{ color: "#b8b4d0" }}>Tente novamente em instantes.</p>
          <button onClick={reset} style={{ padding: "12px 24px", borderRadius: 999, border: 0, background: "#b69cff", fontWeight: 600, cursor: "pointer" }}>
            Tentar de novo
          </button>
        </div>
      </body>
    </html>
  );
}
