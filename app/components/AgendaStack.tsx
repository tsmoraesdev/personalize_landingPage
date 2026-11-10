"use client";

import { useEffect, useRef } from "react";
import Reveal from "./Reveal";
import { products } from "../data/products";
import { whatsappProductLink } from "../lib/config";

export default function AgendaStack() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;

      const section = sectionRef.current;
      const stack = stackRef.current;
      const indicator = indicatorRef.current;
      if (!section || !stack) return;

      // quanto da seção já foi rolado: 0 (início) → 1 (fim)
      const total = section.offsetHeight - window.innerHeight;
      const rect = section.getBoundingClientRect();
      const progress =
        total > 0 ? Math.min(Math.max(-rect.top / total, 0), 1) : 0;

      // as agendas terminam de abrir com ~70% da rolagem e ficam paradas
      // até o fim; a curva suaviza o começo e o final do movimento
      const raw = Math.min(progress * 1.45, 1);
      const spread = raw * raw * (3 - 2 * raw);

      // o CSS (globals.css) faz o resto usando essa variável
      stack.style.setProperty("--spread", spread.toFixed(4));

      if (indicator) {
        indicator.style.opacity = String(Math.max(0, 1 - progress * 2.4));
      }
    };

    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);

    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="agenda-stack-section"
      id="colecao"
    >
      <div className="agenda-stack-sticky">
        <Reveal className="stack-heading">
          <span>UMA COLEÇÃO FEITA PARA VOCÊ</span>

          <h2>
            Seu universo
            <br />
            <em>em papel.</em>
          </h2>
        </Reveal>

        <div className="agenda-stack" ref={stackRef}>
          {products.map((product, index) => (
            <article
              className={`stack-card stack-card-${index + 1}`}
              key={product.name}
            >
              <img
                src={product.image}
                alt={product.name}
              />

              <div className="stack-card-bottom">
                <h3>{product.name}</h3>

                <a
                  href={whatsappProductLink(product.name)}
                  target="_blank"
                  rel="noreferrer"
                  data-track="clicou_whatsapp"
                  data-product={product.slug}
                >
                  Pedir pelo WhatsApp ↗
                </a>
              </div>
            </article>
          ))}
        </div>

        <div className="stack-scroll-indicator" ref={indicatorRef}>
          ROLE PARA DESCOBRIR
          <span>↓</span>
        </div>
      </div>
    </section>
  );
}
