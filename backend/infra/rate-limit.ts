import { AppError } from "@/backend/infra/errors";

// Limite de requisições em memória (janela deslizante). Protege contra abuso básico.
// Observação: em ambiente serverless cada instância tem sua própria memória; por isso as regras
// críticas (cooldown/limite de envio de OTP) também são aplicadas no banco de dados.

const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): void {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    const retryAfter = Math.ceil((windowMs - (now - recent[0])) / 1000);
    throw new AppError(429, "RATE_LIMITED", "Muitas tentativas. Aguarde um instante e tente novamente.", { retryAfter });
  }
  recent.push(now);
  hits.set(key, recent);

  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
  }
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "unknown").trim();
}

export function _resetRateLimitForTests() {
  hits.clear();
}
