// Validação de entrada. É código puro (sem dependências) e roda tanto no navegador
// (feedback imediato) quanto no backend (validação que realmente vale — RF04).

export type FieldErrors = Record<string, string>;
export type Validated<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

export type LeadInput = { name: string; email: string; whatsapp: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// 55 + DDD (11–99) + celular (9 dígitos começando em 9) ou fixo (8 dígitos começando em 2–5)
const BR_PHONE_RE = /^55[1-9][1-9](9\d{8}|[2-5]\d{7})$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

/** Normaliza para somente dígitos com DDI 55. Retorna null se não for um telefone brasileiro válido. */
export function normalizeWhatsapp(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = digits.replace(/^0+/, "");
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  return BR_PHONE_RE.test(digits) ? digits : null;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length <= 190 && EMAIL_RE.test(email) && !email.includes("..");
}

/** CPF só com dígitos, se os dois dígitos verificadores baterem; null se inválido. */
export function normalizeCpf(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return null;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]) ? d : null;
}

const asString = (v: unknown) => (typeof v === "string" ? v : "");

export function validateLead(input: unknown): Validated<LeadInput> {
  const errors: FieldErrors = {};
  const obj = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;

  const name = asString(obj.name).replace(/\s+/g, " ").trim();
  if (!name) errors.name = "Informe seu nome.";
  else if (name.length < 2) errors.name = "O nome precisa ter ao menos 2 letras.";
  else if (name.length > 120) errors.name = "O nome é muito longo.";
  else if (CONTROL_CHARS_RE.test(name) || /[<>]/.test(name)) errors.name = "O nome contém caracteres inválidos.";

  const email = normalizeEmail(asString(obj.email));
  if (!email) errors.email = "Informe seu e-mail.";
  else if (!isValidEmail(email)) errors.email = "Informe um e-mail válido.";

  const whatsappRaw = asString(obj.whatsapp).trim();
  let whatsapp = "";
  if (!whatsappRaw) errors.whatsapp = "Informe seu WhatsApp.";
  else {
    const normalized = normalizeWhatsapp(whatsappRaw);
    if (!normalized) errors.whatsapp = "Informe um WhatsApp válido com DDD. Ex.: (92) 99999-9999.";
    else whatsapp = normalized;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, email, whatsapp } };
}

export function validateOtpCode(input: unknown): Validated<{ code: string }> {
  const obj = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const code = asString(obj.code).replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { ok: false, errors: { code: "O código tem 6 números." } };
  return { ok: true, value: { code } };
}

/** "joao.silva@gmail.com" -> "j***@gmail.com" (para logs e telas, sem expor o e-mail inteiro). */
export function maskEmail(email: string): string {
  const [user = "", domain = ""] = email.split("@");
  return `${user.slice(0, 1)}***@${domain}`;
}

/** 5592999999999 -> (92) 99999-9999 */
export function formatWhatsapp(digits: string): string {
  const d = digits.replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digits;
}
