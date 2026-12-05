import { execute, getPool } from "@/backend/infra/db";
import { upsertLead } from "@/backend/services/leads";
import { setMailerForTests, type MailMessage } from "@/backend/integrations/mail";

export const sentMails: MailMessage[] = [];

/** Troca o envio real de e-mail por uma caixa de saída em memória. */
export function installFakeMailer(opts: { failNext?: () => boolean } = {}) {
  sentMails.length = 0;
  setMailerForTests({
    async send(message) {
      if (opts.failNext?.()) throw new Error("smtp down");
      sentMails.push(message);
    },
  });
}

export async function resetDb() {
  const tables = ["webhook_events", "payments", "order_items", "orders", "email_verifications", "event_logs", "leads"];
  await execute("SET FOREIGN_KEY_CHECKS = 0");
  for (const t of tables) await execute(`TRUNCATE TABLE ${t}`);
  await execute("SET FOREIGN_KEY_CHECKS = 1");
}

export async function createLead(overrides: Partial<{ name: string; email: string; whatsapp: string }> = {}) {
  const { lead } = await upsertLead({
    name: "Maria Souza",
    email: "maria@example.com",
    whatsapp: "5592999999999",
    ...overrides,
  });
  return lead;
}

/** Extrai o código de 6 dígitos do último e-mail enviado. */
export function lastOtpCode(): string {
  const mail = sentMails[sentMails.length - 1];
  const match = mail?.text.match(/\b(\d{6})\b/);
  if (!match) throw new Error("Nenhum OTP encontrado no último e-mail");
  return match[1];
}

export async function closeDb() {
  await getPool().end();
}
