import Link from "next/link";

export default function NotFound() {
  return (
    <main className="order-page">
      <section className="order-card">
        <div className="order-icon is-error">?</div>
        <h1>Página não encontrada</h1>
        <p>O endereço que você acessou não existe ou foi movido.</p>
        <div className="order-actions">
          <Link className="button button-accent" href="/">
            Voltar ao site <span>→</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
