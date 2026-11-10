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
