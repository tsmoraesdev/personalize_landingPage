// Formatação compartilhada (usada por frontend e backend).

export const formatPrice = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "PZ-000123" — número do pedido exibido ao cliente. */
export const orderNumber = (id: number) => `PZ-${String(id).padStart(6, "0")}`;

const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Manaus",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** 10/11/2026 11:03 (horário de Manaus). Aceita Date ou string ISO; vazio se nulo. */
export const formatDateTime = (value: Date | string | null | undefined) =>
  value ? dateTimeFmt.format(new Date(value)) : "—";
