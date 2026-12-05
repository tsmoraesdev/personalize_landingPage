import { randomUUID } from "node:crypto";
import { isAppError, AppError } from "@/backend/infra/errors";
import { logger } from "@/backend/infra/logger";
import { getLeadSession, isAdmin } from "@/backend/infra/session";

type Handler<C> = (request: Request, context: C) => Promise<Response>;

/** Resposta de erro padronizada: { error: { code, message, fields?, requestId } } */
export function errorResponse(status: number, code: string, message: string, extra?: Record<string, unknown>, headers?: HeadersInit) {
  return Response.json({ error: { code, message, ...extra } }, { status, headers });
}

/**
 * Envolve um route handler com tratamento de erros (RNF05):
 * - AppError -> status/mensagem seguros;
 * - qualquer outro erro -> log (com stack) + alerta no Discord + mensagem genérica ao usuário.
 */
export function apiHandler<C = unknown>(name: string, handler: Handler<C>): Handler<C> {
  return async (request, context) => {
    const requestId = randomUUID();
    try {
      const res = await handler(request, context);
      res.headers.set("x-request-id", requestId);
      return res;
    } catch (err) {
      if (isAppError(err)) {
        const headers: Record<string, string> = { "x-request-id": requestId };
        const retryAfter = err.details?.retryAfter;
        if (typeof retryAfter === "number") headers["retry-after"] = String(retryAfter);
        if (err.status >= 500) {
          await logger.error(`api.${name}`, err.message, { code: err.code, requestId, ...err.details });
        }
        const fields = err.details?.fields;
        return errorResponse(err.status, err.code, err.message, { ...(fields ? { fields } : {}), requestId }, headers);
      }
      await logger.error(`api.${name}`, err instanceof Error ? err.message : "Erro desconhecido", {
        requestId,
        url: new URL(request.url).pathname,
        method: request.method,
        error: err,
      });
      return errorResponse(500, "INTERNAL_ERROR", "Ocorreu um erro inesperado. Tente novamente em instantes.", { requestId }, { "x-request-id": requestId });
    }
  };
}

/** Lê o corpo JSON (objeto). Falha com 400 se for inválido. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    const text = await request.text();
    if (text.length > 20_000) throw new AppError(413, "PAYLOAD_TOO_LARGE", "Requisição grande demais.");
    return text ? JSON.parse(text) : {};
  } catch (err) {
    if (isAppError(err)) throw err;
    throw new AppError(400, "INVALID_JSON", "O corpo da requisição não é um JSON válido.");
  }
}

export async function requireLeadSession(): Promise<number> {
  const id = await getLeadSession();
  if (!id) throw new AppError(401, "NO_SESSION", "Sua sessão expirou. Preencha seus dados novamente.");
  return id;
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new AppError(401, "UNAUTHORIZED", "Acesso restrito.");
}
