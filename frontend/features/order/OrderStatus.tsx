"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { track } from "@/frontend/lib/analytics";
import { ApiError, api } from "@/frontend/lib/api-client";
import { formatPrice } from "@/shared/format";
import { whatsappOrderLink } from "@/shared/site";

type OrderInfo = {
  id: string;
  number: string;
  product: string;
  items?: { name: string; quantity: number; unitPriceCents: number }[];
  amountCents: number;
  status: "PENDENTE" | "PAGO" | "CANCELADO";
  paidAt: string | null;
};

const POLL_MS = 3000;
const MAX_POLLS = 40; // ~2 minutos

/**
 * Página de retorno do Mercado Pago. Ela NÃO decide se o pedido foi pago (RF17): apenas consulta
 * o backend, que só marca PAGO depois de validar a notificação do pagamento.
 */
export default function OrderStatus({ publicId }: { publicId: string }) {
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const tracked = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const res = await api<{ order: OrderInfo }>(`/api/orders/${publicId}`);
        if (cancelled) return;
        setOrder(res.order);
        setError(null);
        if (res.order.status !== "PENDENTE") return;
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setError("Não encontramos este pedido.");
          return;
        }
      }
      polls += 1;
      if (polls >= MAX_POLLS) {
        setGaveUp(true);
        return;
      }
      timer = setTimeout(load, POLL_MS);
    }

    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [publicId]);

  useEffect(() => {
    if (order?.status !== "PAGO" || tracked.current) return;
    tracked.current = true;
    try {
      const key = `pz_tracked_${order.id}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // sessionStorage indisponível: tudo bem
    }
    try {
      localStorage.removeItem("pz_cart_v1"); // compra concluída: esvazia o carrinho
    } catch {
      // ignora
    }
    track("compra_concluida", { value: order.amountCents / 100, currency: "BRL", order: order.number });
  }, [order]);

  if (error) {
    return (
      <section className="order-card">
        <div className="order-icon is-error">!</div>
        <h1>Pedido não encontrado</h1>
        <p>{error}</p>
        <Link className="button button-accent" href="/">
          Voltar ao site <span>→</span>
        </Link>
      </section>
    );
  }

  if (!order) {
    return (
      <section className="order-card" aria-busy="true">
        <div className="order-icon is-wait" />
        <h1>Carregando seu pedido...</h1>
      </section>
    );
  }

  const summary = (
    <dl className="checkout-summary order-summary">
      <div>
        <dt>Pedido</dt>
        <dd>{order.number}</dd>
      </div>
      {(order.items?.length ? order.items : [{ name: order.product, quantity: 1, unitPriceCents: order.amountCents }]).map((it) => (
        <div key={it.name}>
          <dt>{it.quantity}x</dt>
          <dd>{it.name}</dd>
        </div>
      ))}
      <div>
        <dt>Total</dt>
        <dd>{formatPrice(order.amountCents)}</dd>
      </div>
      <div>
        <dt>Situação</dt>
        <dd>{order.status}</dd>
      </div>
    </dl>
  );

  if (order.status === "PAGO") {
    return (
      <section className="order-card">
        <div className="order-icon">✔</div>
        <span className="hero-overline">Pagamento aprovado</span>
        <h1>Obrigado pela compra!</h1>
        <p>Enviamos a confirmação e o comprovante em PDF para o seu e-mail.</p>
        {summary}
        <div className="order-actions">
          <a className="button button-accent" href={whatsappOrderLink(order.number, order.product, order.amountCents)} target="_blank" rel="noreferrer" data-track="clicou_whatsapp">
            Enviar detalhes da personalização <span>↗</span>
          </a>
          <a className="button button-ghost" href={`/api/orders/${order.id}/receipt`}>
            Baixar comprovante (PDF) <span>↓</span>
          </a>
          <Link className="link-button" href="/">
            Voltar ao site
          </Link>
        </div>
      </section>
    );
  }

  if (order.status === "CANCELADO") {
    return (
      <section className="order-card">
        <div className="order-icon is-error">✕</div>
        <h1>Pagamento não concluído</h1>
        <p>O pagamento foi cancelado ou não foi aprovado. Nenhuma cobrança foi confirmada para este pedido.</p>
        {summary}
        <div className="order-actions">
          <Link className="button button-accent" href="/#produtos">
            Tentar novamente <span>→</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="order-card" aria-live="polite">
      <div className="order-icon is-wait" />
      <span className="hero-overline">Aguardando confirmação</span>
      <h1>{gaveUp ? "Ainda estamos confirmando" : "Confirmando seu pagamento..."}</h1>
      <p>
        {gaveUp
          ? "O banco ainda não nos avisou. Assim que o pagamento for confirmado, você receberá um e-mail com o comprovante. Você pode fechar esta página."
          : "Isso costuma levar poucos segundos. Não feche esta página."}
      </p>
      {summary}
      <div className="order-actions">
        <Link className="link-button" href="/">
          Voltar ao site
        </Link>
      </div>
    </section>
  );
}
