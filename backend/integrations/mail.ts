import nodemailer, { type Transporter } from "nodemailer";
import { AppError } from "@/backend/infra/errors";
import { env } from "@/backend/config/env";
import { logger } from "@/backend/infra/logger";

export type MailAttachment = { filename: string; content: Buffer; contentType: string };
export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
};

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

let transporter: Transporter | null = null;
let override: Mailer | null = null;

/** Permite trocar o envio de e-mail nos testes. */
export function setMailerForTests(mailer: Mailer | null) {
  override = mailer;
}

function getTransporter(): Transporter {
  if (!transporter) {
    if (!env.smtpHost) throw new AppError(500, "MAIL_NOT_CONFIGURED", "O envio de e-mail não está configurado.");
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transporter;
}

export async function sendMail(message: MailMessage): Promise<void> {
  if (override) return override.send(message);

  if (env.mailDriver === "console") {
    if (env.isProd) {
      throw new AppError(500, "MAIL_NOT_CONFIGURED", "O envio de e-mail não está configurado.");
    }
    // Somente desenvolvimento: mostra o e-mail (inclusive o código OTP) no terminal.
    console.log(`\n📧 [e-mail simulado] para: ${message.to}\n   assunto: ${message.subject}\n${message.text}\n`);
    return;
  }

  try {
    await getTransporter().sendMail({
      from: env.mailFrom,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      attachments: message.attachments,
    });
  } catch (err) {
    await logger.error("mail.send_failed", "Falha ao enviar e-mail", { subject: message.subject, error: err });
    throw new AppError(502, "EMAIL_SEND_FAILED", "Não foi possível enviar o e-mail agora. Tente novamente em instantes.");
  }
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Layout básico, compatível com clientes de e-mail (tabelas e estilos inline). */
export function emailLayout(title: string, bodyHtml: string): string {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#0d0b1d;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#f7f4ff">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" style="max-width:520px;background:#14122a;border:1px solid #302b4d;border-radius:16px" cellpadding="0" cellspacing="0">
      <tr><td style="padding:28px 28px 8px;font-size:12px;letter-spacing:3px;color:#b69cff">PERSONALIZE</td></tr>
      <tr><td style="padding:0 28px 8px;font-size:22px;font-weight:bold">${escapeHtml(title)}</td></tr>
      <tr><td style="padding:8px 28px 28px;font-size:15px;line-height:1.6;color:#d9d5ee">${bodyHtml}</td></tr>
    </table>
    <p style="font-size:12px;color:#8a85a8">Você recebeu este e-mail porque informou este endereço em personalize.</p>
  </td></tr></table></body></html>`;
}
