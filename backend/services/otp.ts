import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { execute, query, queryOne, withTransaction } from "@/backend/infra/db";
import { env } from "@/backend/config/env";
import { AppError } from "@/backend/infra/errors";
import { logger } from "@/backend/infra/logger";
import { maskEmail } from "@/shared/validation";
import { requireLead } from "@/backend/services/leads";
import { emailLayout, escapeHtml, sendMail } from "@/backend/integrations/mail";

// Parâmetros do OTP (RF05–RF10)
export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60_000; // RF07: 5 minutos
export const OTP_MAX_ATTEMPTS = 5; // RF08
export const OTP_RESEND_COOLDOWN_MS = 60_000; // evita disparar e-mails em sequência
export const OTP_MAX_SENDS_PER_HOUR = 5;

/** RF05: código numérico de 6 dígitos gerado com CSPRNG (mantém zeros à esquerda). */
export function generateOtp(): string {
  return randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
}

/** RNF03: guardamos só o HMAC-SHA256 (com pepper do servidor), vinculado ao lead. */
export function hashOtp(leadId: number, code: string): string {
  return createHmac("sha256", env.otpPepper).update(`${leadId}:${code}`).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function buildOtpEmail(name: string, code: string) {
  const minutes = OTP_TTL_MS / 60_000;
  const firstName = name.split(" ")[0];
  return {
    subject: `${code} é o seu código de verificação`,
    text: `Olá, ${firstName}!\n\nSeu código de verificação é: ${code}\n\nEle vale por ${minutes} minutos e só pode ser usado uma vez. Se você não pediu este código, ignore esta mensagem.\n\nPersonalize`,
    html: emailLayout(
      "Seu código de verificação",
      `<p>Olá, ${escapeHtml(firstName)}!</p>
       <p>Use o código abaixo para confirmar seu e-mail:</p>
       <p style="font-size:34px;letter-spacing:10px;font-weight:bold;color:#74e6ff;margin:18px 0">${code}</p>
       <p>O código <strong>expira em ${minutes} minutos</strong> e só pode ser usado uma vez.<br>Se você não pediu este código, ignore esta mensagem.</p>`,
    ),
  };
}

type SendResult = { expiresAt: Date; expiresInSeconds: number; resendInSeconds: number; email: string };

/** RF05/RF06/RF10: gera um novo OTP, invalida o anterior e envia por e-mail. */
export async function sendOtp(leadId: number, now: Date = new Date()): Promise<SendResult> {
  const lead = await requireLead(leadId);
  if (lead.email_verified) {
    throw new AppError(409, "ALREADY_VERIFIED", "Este e-mail já foi verificado.");
  }

  // Cooldown e limite por hora — aplicados no banco, valem para qualquer instância do servidor.
  const last = await queryOne<{ created_at: Date }>(
    "SELECT created_at FROM email_verifications WHERE lead_id = ? ORDER BY id DESC LIMIT 1",
    [leadId],
  );
  if (last) {
    const elapsed = now.getTime() - last.created_at.getTime();
    if (elapsed >= 0 && elapsed < OTP_RESEND_COOLDOWN_MS) {
      const retryAfter = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
      throw new AppError(429, "RESEND_TOO_SOON", `Aguarde ${retryAfter}s para pedir um novo código.`, { retryAfter });
    }
  }
  const hourAgo = new Date(now.getTime() - 60 * 60_000);
  const [{ total }] = await query<{ total: number }>(
    "SELECT COUNT(*) AS total FROM email_verifications WHERE lead_id = ? AND created_at > ?",
    [leadId, hourAgo],
  );
  if (Number(total) >= OTP_MAX_SENDS_PER_HOUR) {
    throw new AppError(429, "TOO_MANY_CODES", "Você pediu códigos demais. Tente novamente em alguns minutos.", { retryAfter: 600 });
  }

  const code = generateOtp();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  const verificationId = await withTransaction(async (conn) => {
    // RF10/RN05: o novo código invalida o anterior
    await execute(
      "UPDATE email_verifications SET invalidated_at = ? WHERE lead_id = ? AND used_at IS NULL AND invalidated_at IS NULL",
      [now, leadId],
      conn,
    );
    const result = await execute(
      "INSERT INTO email_verifications (lead_id, code_hash, expires_at, max_attempts, created_at) VALUES (?, ?, ?, ?, ?)",
      [leadId, hashOtp(leadId, code), expiresAt, OTP_MAX_ATTEMPTS, now],
      conn,
    );
    return result.insertId;
  });

  try {
    await sendMail({ to: lead.email, ...buildOtpEmail(lead.name, code) });
  } catch (err) {
    // Não consome cooldown/limite se o e-mail nem saiu.
    await execute("DELETE FROM email_verifications WHERE id = ?", [verificationId]);
    throw err;
  }

  await logger.info("otp.sent", "Código OTP enviado", { leadId, email: maskEmail(lead.email), verificationId });
  return {
    expiresAt,
    expiresInSeconds: OTP_TTL_MS / 1000,
    resendInSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
    email: maskEmail(lead.email),
  };
}

type VerifyOutcome =
  | { kind: "ok" }
  | { kind: "none" }
  | { kind: "expired" }
  | { kind: "exceeded" }
  | { kind: "invalid"; remaining: number };

/**
 * RF08/RF09/RF11: confere o código.
 * Valida existência, expiração, tentativas e uso anterior (RNF03). Em caso de acerto o OTP é
 * consumido e o lead passa a ter email_verificado = true.
 */
export async function verifyOtp(leadId: number, code: string, now: Date = new Date()): Promise<void> {
  const lead = await requireLead(leadId);
  if (lead.email_verified) return; // idempotente

  const outcome = await withTransaction<VerifyOutcome>(async (conn) => {
    const rows = await query<{
      id: number;
      code_hash: string;
      expires_at: Date;
      attempts: number;
      max_attempts: number;
    }>(
      `SELECT id, code_hash, expires_at, attempts, max_attempts FROM email_verifications
       WHERE lead_id = ? AND used_at IS NULL AND invalidated_at IS NULL
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [leadId],
      conn,
    );
    const row = rows[0];
    if (!row) return { kind: "none" };

    // RF07/RN02: expirado
    if (row.expires_at.getTime() <= now.getTime()) {
      await execute("UPDATE email_verifications SET invalidated_at = ? WHERE id = ?", [now, row.id], conn);
      return { kind: "expired" };
    }
    // RF08/RN04: já estourou o limite
    if (row.attempts >= row.max_attempts) {
      await execute("UPDATE email_verifications SET invalidated_at = ? WHERE id = ?", [now, row.id], conn);
      return { kind: "exceeded" };
    }

    if (!safeEqualHex(row.code_hash, hashOtp(leadId, code))) {
      const attempts = row.attempts + 1;
      const exhausted = attempts >= row.max_attempts;
      await execute(
        "UPDATE email_verifications SET attempts = ?, invalidated_at = ? WHERE id = ?",
        [attempts, exhausted ? now : null, row.id],
        conn,
      );
      return exhausted ? { kind: "exceeded" } : { kind: "invalid", remaining: row.max_attempts - attempts };
    }

    // RF09/RN03: uso único — a marcação e o resultado acontecem na mesma transação
    await execute("UPDATE email_verifications SET used_at = ?, attempts = attempts + 1 WHERE id = ?", [now, row.id], conn);
    // RF11
    await execute("UPDATE leads SET email_verified = 1, email_verified_at = ? WHERE id = ?", [now, leadId], conn);
    return { kind: "ok" };
  });

  switch (outcome.kind) {
    case "ok":
      await logger.info("otp.verified", "E-mail verificado", { leadId, email: maskEmail(lead.email) });
      return;
    case "none":
      throw new AppError(400, "CODE_NOT_FOUND", "Não há um código ativo. Solicite um novo código.");
    case "expired":
      throw new AppError(400, "CODE_EXPIRED", "O código expirou. Solicite um novo código.");
    case "exceeded":
      await logger.warn("otp.attempts_exceeded", "Limite de tentativas do OTP atingido", { leadId });
      throw new AppError(429, "ATTEMPTS_EXCEEDED", "Você errou o código muitas vezes. Ele foi invalidado, solicite um novo código.");
    case "invalid":
      throw new AppError(400, "CODE_INVALID", `Código incorreto. Você ainda tem ${outcome.remaining} ${outcome.remaining === 1 ? "tentativa" : "tentativas"}.`, {
        remainingAttempts: outcome.remaining,
      });
  }
}
