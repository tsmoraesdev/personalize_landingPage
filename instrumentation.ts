import type { Instrumentation } from "next";

// Registra no log estruturado (e alerta no Discord) qualquer erro não tratado do servidor.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logger } = await import("@/backend/infra/logger");
  const error = err as Error & { digest?: string };
  await logger.error("next.request_error", error?.message ?? "Erro desconhecido", {
    digest: error?.digest,
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    error,
  });
};
