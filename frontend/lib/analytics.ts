"use client";

// Eventos do funil (RF21). Enviados ao Google Analytics 4 e ao Microsoft Clarity quando carregados.
export type TrackEvent =
  | "visualizou_produto"
  | "adicionou_ao_carrinho"
  | "clicou_whatsapp"
  | "enviou_formulario"
  | "email_verificado"
  | "iniciou_checkout"
  | "compra_concluida";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export function track(event: TrackEvent, params: Record<string, string | number | boolean> = {}): void {
  if (typeof window === "undefined") return;
  try {
    window.gtag?.("event", event, params);
    window.clarity?.("event", event);
  } catch {
    // analytics nunca pode quebrar a página
  }
}
