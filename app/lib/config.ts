// Configurações gerais do site.
// Depois, mova estes valores para variáveis de ambiente (.env.local).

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
  whatsappLink("Olá! Vim pelo site da Personalize e quero fazer um pedido.");

export const formatPrice = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "PZ-000123" — número do pedido exibido ao cliente. */
export const orderNumber = (id: number) => `PZ-${String(id).padStart(6, "0")}`;

/** Mensagem de confirmação do pedido pelo WhatsApp (abre a conversa com a loja). */
export const whatsappOrderLink = (number: string, productName: string, amountCents: number) =>
  whatsappLink(
    `Olá! Acabei de pagar o pedido ${number} (${productName} — ${formatPrice(amountCents)}). Podem confirmar o recebimento?`,
  );
