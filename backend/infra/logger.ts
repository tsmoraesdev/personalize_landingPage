import "server-only";
import { execute } from "@/backend/infra/db";
import { env } from "@/backend/config/env";
import { sendDiscordAlert } from "@/backend/infra/discord";

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogContext = Record<string, unknown>;

const SENSITIVE_KEY = /pass|token|secret|authorization|cookie|code_hash|^code$|api[-_]?key/i;

/** Remove segredos do contexto antes de gravar (o OTP, tokens e senhas nunca vão para o log). */
export function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[...]";
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => sanitize(v, depth + 1));
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack?.split("\n").slice(0, 6).join("\n") };
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY.test(k) ? "[redacted]" : sanitize(v, depth + 1);
    }
    return out;
  }
  if (typeof value === "string" && value.length > 500) return `${value.slice(0, 500)}…`;
  return value;
}

async function write(level: LogLevel, event: string, message: string, context?: LogContext) {
  const safe = context ? (sanitize(context) as LogContext) : undefined;

  // 1) stdout em JSON (coletado pelo provedor de deploy: Vercel logs, docker logs...)
  const line = JSON.stringify({ time: new Date().toISOString(), level, event, message, ...(safe ? { context: safe } : {}) });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else if (process.env.NODE_ENV !== "test") console.log(line);

  // 2) banco (alimenta o dashboard e a exportação para o Google Drive). Falha aqui nunca propaga.
  if (env.logToDb && level !== "debug") {
    try {
      await execute("INSERT INTO event_logs (level, event, message, context) VALUES (?, ?, ?, ?)", [
        level,
        event.slice(0, 80),
        message.slice(0, 500),
        safe ? JSON.stringify(safe) : null,
      ]);
    } catch (err) {
      console.error(JSON.stringify({ level: "error", event: "logger.db_failed", message: String(err) }));
    }
  }

  // 3) alerta no Discord para erros
  if (level === "error") {
    await sendDiscordAlert({
      title: `${event}`,
      description: message,
      dedupeKey: `${event}:${message}`.slice(0, 200),
      fields: safe ? Object.fromEntries(Object.entries(safe).slice(0, 6).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) : undefined,
    });
  }
}

export const logger = {
  debug: (event: string, message: string, context?: LogContext) => write("debug", event, message, context),
  info: (event: string, message: string, context?: LogContext) => write("info", event, message, context),
  warn: (event: string, message: string, context?: LogContext) => write("warn", event, message, context),
  error: (event: string, message: string, context?: LogContext) => write("error", event, message, context),
};
