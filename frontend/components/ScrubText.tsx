"use client";

import { useEffect, useRef } from "react";

type Part = { text: string; em?: boolean };

/**
 * Título cujas palavras "acendem" conforme a rolagem (efeito cinematográfico).
 * Sem JavaScript ou com movimento reduzido, o texto aparece inteiro.
 */
export default function ScrubText({ lines, className = "" }: { lines: Part[][]; className?: string }) {
  const ref = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    el.dataset.scrub = "on";
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 quando o título entra por baixo; 1 quando passa do meio da tela
      const p = Math.min(Math.max((vh * 0.9 - r.top) / (vh * 0.55 + r.height * 0.4), 0), 1);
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
  }, []);

  const total = lines.reduce((n, l) => n + l.reduce((m, part) => m + part.text.split(" ").filter(Boolean).length, 0), 0);
  let i = 0;

  return (
    <h2 ref={ref} className={`scrub ${className}`} style={{ ["--n" as string]: total }}>
      {lines.map((line, li) => (
        <span className="scrub-line" key={li}>
          {line.map((part, pi) => {
            const words = part.text.split(" ").filter(Boolean).map((w) => (
              <span className="scrub-word" style={{ ["--i" as string]: i++ }} key={`${li}-${pi}-${i}`}>
                {w}{" "}
              </span>
            ));
            return part.em ? <em key={pi}>{words}</em> : <span key={pi}>{words}</span>;
          })}
        </span>
      ))}
    </h2>
  );
}
