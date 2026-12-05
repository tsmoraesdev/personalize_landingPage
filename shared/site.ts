// Dados públicos do site (WhatsApp, Instagram) e geradores de link.

import { formatPrice } from "@/shared/format";

// ATENÇÃO: confira este número. Formato: 55 + DDD + 9 dígitos (13 números no total).
export const WHATSAPP_NUMBER =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "55929985647010";

export const INSTAGRAM_REEL_URL =
  "https://www.instagram.com/reel/De93hqPpvvl/?vrfl=MWw5a2FwNzh3cTQ2ZA==";

export const INSTAGRAM_EMBED_URL =
  "https://www.instagram.com/reel/De93hqPpvvl/embed";

export const whatsappLink = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

export const whatsappProductLink = (productName: string) =>
  whatsappLink(`Olá! Gostaria de saber mais sobre o produto ${productName}.`);

export const whatsappGeneralLink = () =>
  whatsappLink("Olá! Vim pelo site da Personalize e tenho uma dúvida.");

/** WhatsApp só para quem quer uma personalização específica (a compra comum é feita no carrinho). */
export const whatsappCustomLink = () =>
  whatsappLink("Olá! Vim pelo site da Personalize e gostaria de uma personalização específica na minha agenda.");

/** Pós-compra: só para quem quer combinar uma personalização específica para o pedido. */
export const whatsappOrderLink = (number: string, productName: string, amountCents: number) =>
  whatsappLink(
    `Olá! Fiz o pedido ${number} (${productName} — ${formatPrice(amountCents)}) e quero combinar uma personalização específica.`,
  );

