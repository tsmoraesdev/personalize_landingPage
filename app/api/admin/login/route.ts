import { AppError } from "@/backend/infra/errors";
import { env } from "@/backend/config/env";
import { apiHandler, readJson } from "@/backend/infra/http";
import { logger } from "@/backend/infra/logger";
import { clientIp, rateLimit } from "@/backend/infra/rate-limit";
import { setAdminSession } from "@/backend/infra/session";
import { checkAdminPassword } from "@/backend/services/admin";

export const dynamic = "force-dynamic";

/** POST /api/admin/login — { password } -> cookie de sessão do administrador. */
export const POST = apiHandler("admin.login", async (request) => {
  if (!env.adminPassword) {
    throw new AppError(503, "ADMIN_DISABLED", "Área administrativa não configurada (ADMIN_PASSWORD).");
  }
  rateLimit(`admin-login:${clientIp(request)}`, 5, 15 * 60_000);

  const body = (await readJson(request)) as { password?: unknown };
  const password = typeof body.password === "string" ? body.password : "";
  if (!checkAdminPassword(password)) {
    await logger.warn("admin.login_failed", "Tentativa de login inválida", { ip: clientIp(request) });
    throw new AppError(401, "INVALID_CREDENTIALS", "Senha incorreta.");
  }
  await setAdminSession();
  await logger.info("admin.login", "Login no painel administrativo");
  return Response.json({ ok: true });
});
