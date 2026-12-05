"use client";

import { useEffect, useRef } from "react";

/**
 * Camada de imersão da landing (só efeitos visuais, nenhuma regra de negócio):
 *  - poeira de papel flutuando em profundidade (canvas, reage ao mouse e à rolagem);
 *  - luz que segue o cursor, vinheta e grão de filme;
 *  - variáveis CSS globais: --mx/--my (ponteiro, -1..1) e --scroll (px) usadas pelo CSS;
 *  - inclinação 3D com brilho em elementos [data-tilt] e botões "magnéticos".
 * Respeita prefers-reduced-motion (não ativa nada) e só usa ponteiro fino (mouse/caneta) nos efeitos de cursor.
 */
export default function Immersion() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;

    const root = document.documentElement;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d") ?? null;
    const finePointer = window.matchMedia("(pointer: fine)").matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let scrollY = window.scrollY;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let raf = 0;
    let running = true;

    type Mote = { x: number; y: number; z: number; r: number; vx: number; vy: number; phase: number; hue: number };
    let motes: Mote[] = [];

    const seed = () => {
      const count = Math.round(Math.min(70, Math.max(22, width / 20)));
      motes = Array.from({ length: count }, () => {
        const z = 0.15 + Math.random() * 0.85; // 1 = perto, 0 = longe
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          z,
          r: 0.6 + z * 2.2,
          vx: (Math.random() - 0.5) * 0.12 * z,
          vy: -0.05 - Math.random() * 0.18 * z,
          phase: Math.random() * Math.PI * 2,
          hue: Math.random() < 0.7 ? 268 : 190, // lilás ou ciano, como a marca
        };
      });
    };

    const resize = () => {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const frame = (t: number) => {
      raf = 0;
      if (!running) return;

      // suaviza o ponteiro (inércia)
      curX += (targetX - curX) * 0.06;
      curY += (targetY - curY) * 0.06;
      root.style.setProperty("--mx", curX.toFixed(4));
      root.style.setProperty("--my", curY.toFixed(4));
      root.style.setProperty("--scroll", String(Math.round(scrollY)));

      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        for (const m of motes) {
          m.x += m.vx + Math.sin(t / 2600 + m.phase) * 0.12 * m.z;
          m.y += m.vy;
          if (m.y < -10) m.y = height + 10;
          if (m.x < -10) m.x = width + 10;
          if (m.x > width + 10) m.x = -10;

          // paralaxe: partículas próximas se movem mais que as distantes
          let px = m.x - curX * 38 * m.z;
          let py = m.y - curY * 22 * m.z - scrollY * 0.18 * m.z;
          py = ((py % (height + 20)) + (height + 20)) % (height + 20) - 10;
          px = ((px % (width + 20)) + (width + 20)) % (width + 20) - 10;

          const twinkle = 0.55 + 0.45 * Math.sin(t / 900 + m.phase * 3);
          const alpha = (0.1 + m.z * 0.38) * twinkle;
          const rad = m.r * (m.z > 0.75 ? 3.4 : 2.6); // as mais próximas ficam "fora de foco"
          const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
          g.addColorStop(0, `hsla(${m.hue}, 90%, 88%, ${alpha})`);
          g.addColorStop(0.4, `hsla(${m.hue}, 90%, 78%, ${alpha * 0.45})`);
          g.addColorStop(1, `hsla(${m.hue}, 90%, 70%, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf && running) raf = requestAnimationFrame(frame);
    };

    const onScroll = () => {
      scrollY = window.scrollY;
    };

    // ---------- ponteiro: luz, paralaxe, tilt e botões magnéticos ----------
    let tiltEl: HTMLElement | null = null;
    let pending: PointerEvent | null = null;
    let pointerRaf = 0;

    const resetTilt = (el: HTMLElement | null) => {
      if (!el) return;
      el.classList.remove("is-tilting");
      el.style.setProperty("--tx", "0");
      el.style.setProperty("--ty", "0");
    };

    const handlePointer = () => {
      pointerRaf = 0;
      const e = pending;
      pending = null;
      if (!e) return;

      targetX = (e.clientX / window.innerWidth) * 2 - 1;
      targetY = (e.clientY / window.innerHeight) * 2 - 1;
      root.style.setProperty("--px", `${e.clientX}px`);
      root.style.setProperty("--py", `${e.clientY}px`);

      const target = e.target as Element | null;

      // inclinação 3D com brilho (cards e quadro do produto)
      const tilt = target?.closest<HTMLElement>("[data-tilt]") ?? null;
      if (tilt !== tiltEl) {
        resetTilt(tiltEl);
        tiltEl = tilt;
      }
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        tilt.classList.add("is-tilting");
        tilt.style.setProperty("--tx", nx.toFixed(3));
        tilt.style.setProperty("--ty", ny.toFixed(3));
        tilt.style.setProperty("--gx", `${((nx + 1) / 2) * 100}%`);
        tilt.style.setProperty("--gy", `${((ny + 1) / 2) * 100}%`);
      }

      // botões que "puxam" levemente em direção ao cursor
      const btn = target?.closest<HTMLElement>(".button, .product-actions button");
      if (btn) {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
        btn.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
        btn.dataset.magnet = "1";
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pending = e;
      if (!pointerRaf) pointerRaf = requestAnimationFrame(handlePointer);
    };

    const onPointerOut = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.dataset?.magnet) {
        el.style.translate = "";
        delete el.dataset.magnet;
      }
      const tilt = el?.closest?.<HTMLElement>("[data-tilt]");
      if (tilt && !tilt.contains(e.relatedTarget as Node | null)) {
        resetTilt(tilt);
        if (tiltEl === tilt) tiltEl = null;
      }
    };

    const onVisibility = () => {
      running = !document.hidden;
      if (running) start();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    if (finePointer) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("pointerout", onPointerOut);
    }
    root.classList.add("immersive");
    start();

    return () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      if (pointerRaf) cancelAnimationFrame(pointerRaf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerout", onPointerOut);
      root.classList.remove("immersive");
    };
  }, []);

  return (
    <div className="immersion" aria-hidden="true">
      <canvas ref={canvasRef} className="immersion-dust" />
      <div className="immersion-light" />
      <div className="immersion-vignette" />
      <div className="immersion-grain" />
    </div>
  );
}
