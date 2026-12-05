"use client";

import { formatPrice } from "@/shared/format";
import { useCart } from "@/frontend/features/checkout/CheckoutProvider";

/** Ícone do carrinho no cabeçalho, com a quantidade de itens. */
export function HeaderCartButton() {
  const { count, openCart } = useCart();
  return (
    <button type="button" className="header-cart" onClick={openCart} aria-label={`Abrir carrinho (${count} itens)`}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="9" cy="20" r="1.4" />
        <circle cx="18" cy="20" r="1.4" />
        <path d="M2.5 3.5h2.7l2.3 11.2a1.6 1.6 0 0 0 1.6 1.3h8.1a1.6 1.6 0 0 0 1.6-1.2L20.5 8H6.2" />
      </svg>
      <span>Carrinho</span>
      {count > 0 && <b className="header-cart-badge">{count}</b>}
    </button>
  );
}

/** Botão fixo do celular: leva ao carrinho (ou às agendas, se ainda estiver vazio). */
export function StickyCartCta() {
  const { count, totalCents, openCart } = useCart();
  if (count === 0) {
    return (
      <a className="mobile-sticky-cta" href="#produtos">
        Escolher minha agenda
        <span>↓</span>
      </a>
    );
  }
  return (
    <button type="button" className="mobile-sticky-cta" onClick={openCart}>
      Ver carrinho ({count}) · {formatPrice(totalCents)}
      <span>→</span>
    </button>
  );
}
