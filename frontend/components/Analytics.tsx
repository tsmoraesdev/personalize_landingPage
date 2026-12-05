"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track, type TrackEvent } from "@/frontend/lib/analytics";

const GA_ID = (process.env.NEXT_PUBLIC_GA_ID ?? "").replace(/[^A-Za-z0-9-]/g, "");
const CLARITY_ID = (process.env.NEXT_PUBLIC_CLARITY_ID ?? "").replace(/[^A-Za-z0-9]/g, "");

/**
 * Google Analytics 4 + Microsoft Clarity (RF21 / observabilidade) e captura dos eventos do funil:
 *  - cliques em elementos com `data-track="clicou_whatsapp"`;
 *  - visualização de elementos com `data-view-track="visualizou_produto"` (50% visível, uma vez).
 * A área administrativa nunca é rastreada.
 */
export default function Analytics() {
  const pathname = usePathname();
  const enabled = !pathname.startsWith("/admin");

  useEffect(() => {
    if (!enabled) return;

    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-track]");
      if (!el) return;
      track(el.dataset.track as TrackEvent, el.dataset.product ? { product: el.dataset.product } : {});
    };
    document.addEventListener("click", onClick);

    const seen = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || seen.has(entry.target)) continue;
          seen.add(entry.target);
          const el = entry.target as HTMLElement;
          track(el.dataset.viewTrack as TrackEvent, el.dataset.product ? { product: el.dataset.product } : {});
          observer.unobserve(el);
        }
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll("[data-view-track]").forEach((el) => observer.observe(el));

    return () => {
      document.removeEventListener("click", onClick);
      observer.disconnect();
    };
  }, [enabled, pathname]);

  if (!enabled) return null;

  return (
    <>
      {GA_ID && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}');`}
          </Script>
        </>
      )}
      {CLARITY_ID && (
        <Script id="clarity-init" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");`}
        </Script>
      )}
    </>
  );
}
