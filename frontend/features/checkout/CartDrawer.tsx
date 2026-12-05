"use client";

import { useEffect, useRef } from "react";
import { products } from "@/shared/catalog";
import { formatPrice } from "@/shared/format";
import { whatsappCustomLink } from "@/shared/site";
import { MAX_QTY, useCart } from "@/frontend/features/checkout/CheckoutProvider";

/** Carrinho lateral: lista de agendas, quantidades, total e botão "Finalizar compra". */
export default function CartDrawer({ onClose }: { onClose: () => void }) {
  const { lines, totalCents, count, setQuantity, remove, startCheckout } = useCart();
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      className="cart-drawer"
      aria-labelledby="cart-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) close(); // clique no fundo escuro
      }}
    >
      <div className="cart-panel">
        <header className="cart-head">
          <h2 id="cart-title">
            Seu carrinho <small>({count})</small>
          </h2>
          <button type="button" className="checkout-close cart-close" onClick={close} aria-label="Fechar carrinho">
            ✕
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="cart-empty">
            <p>Seu carrinho está vazio.</p>
            <button type="button" className="button button-accent" onClick={close}>
              Escolher agendas <span>→</span>
            </button>
          </div>
        ) : (
          <>
            <ul className="cart-list">
              {lines.map((line) => {
                const product = products.find((p) => p.slug === line.slug);
                if (!product) return null;
                return (
                  <li key={line.slug} className="cart-item">
                    <img src={product.image} alt="" />
                    <div className="cart-item-info">
                      <strong>{product.name}</strong>
                      <span>{formatPrice(product.priceCents)} cada</span>
                      <div className="cart-qty" role="group" aria-label={`Quantidade de ${product.name}`}>
                        <button type="button" onClick={() => setQuantity(line.slug, line.quantity - 1)} aria-label="Diminuir quantidade">
                          −
                        </button>
                        <output aria-live="polite">{line.quantity}</output>
                        <button
                          type="button"
                          onClick={() => setQuantity(line.slug, line.quantity + 1)}
                          disabled={line.quantity >= MAX_QTY}
                          aria-label="Aumentar quantidade"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="cart-item-side">
                      <strong>{formatPrice(product.priceCents * line.quantity)}</strong>
                      <button type="button" className="link-button" onClick={() => remove(line.slug)}>
                        Remover
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <footer className="cart-foot">
              <div className="cart-total">
                <span>Total</span>
                <strong>{formatPrice(totalCents)}</strong>
              </div>
              <button type="button" className="button button-accent checkout-submit" onClick={startCheckout}>
                Finalizar compra <span>→</span>
              </button>
              <button type="button" className="link-button cart-continue" onClick={close}>
                Continuar comprando
              </button>
              <p className="cart-custom">
                Quer uma personalização específica?{" "}
                <a href={whatsappCustomLink()} target="_blank" rel="noreferrer" data-track="clicou_whatsapp">
                  Fale com a gente no WhatsApp ↗
                </a>
              </p>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
