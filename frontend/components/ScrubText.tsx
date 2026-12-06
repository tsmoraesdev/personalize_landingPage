"use client";

import { createElement, useEffect, useRef } from "react";

type Part = { text: string; em?: boolean };

/**
 * Título que aparece LETRA POR LETRA, de forma suave.
 *  - padrão: acompanha a rolagem (rolar para baixo escreve, rolar para cima apaga);
 *  - auto:   escreve sozinho uma vez, quando a página abre (usado no hero).
 * Sem JavaScript ou com "reduzir movimento", o texto aparece inteiro.
 */
export default function ScrubText({
  lines,
  className = "",
  as = "h2",
  auto = false,
}: {
  lines: Part[][];
  className?: string;
  as?: "h1" | "h2";
  auto?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement | null>(null);

  const label = lines.map((l) => l.map((p) => p.text).join(" ")).join(" ");
  const total = lines.reduce((n, l) => n + l.reduce((m, part) => m + part.text.replace(/\s/g, "").length, 0), 0);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (auto) {
      el.dataset.scrub = "on";
      el.style.setProperty("--p", "0");
      const duration = total * 55 + 500;
      const delay = 350;
      let start = 0;
      let raf = requestAnimationFrame(function tick(now) {
        if (!start) start = now;
        const t = Math.min(Math.max((now - start - delay) / duration, 0), 1);
        // suaviza o começo e o fim
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        el.style.setProperty("--p", eased.toFixed(4));
        if (t < 1) raf = requestAnimationFrame(tick);
      });
      return () => cancelAnimationFrame(raf);
    }

    el.dataset.scrub = "on";
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 quando o título entra por baixo; 1 quando passa do meio da tela
      const p = Math.min(Math.max((vh * 0.92 - r.top) / (vh * 0.5 + r.height * 0.3), 0), 1);
      el.style.setProperty("--p", p.toFixed(4));
    };
    const request = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [auto, total]);

  let i = 0;
  const content = lines.map((line, li) => (
    <span className="scrub-line" key={li}>
      {line.map((part, pi) => {
        const words = part.text.split(" ").filter(Boolean).map((w, wi) => (
          <span key={`${li}-${pi}-${wi}`}>
            <span className="scrub-word" aria-hidden="true">
              {Array.from(w).map((ch, ci) => (
                <span className="scrub-char" style={{ ["--i" as string]: i++ }} key={ci}>
                  {ch}
                </span>
              ))}
            </span>{" "}
          </span>
        ));
        return part.em ? <em key={pi}>{words}</em> : <span key={pi}>{words}</span>;
      })}
    </span>
  ));

  return createElement(
    as,
    { ref, className: `scrub ${className}`, "aria-label": label, style: { ["--n" as string]: total } },
    content
  );
}
