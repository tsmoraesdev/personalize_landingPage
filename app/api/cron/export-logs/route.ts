import { timingSafeEqual } from "node:crypto";
import { AppError } from "@/backend/infra/errors";
import { env } from "@/backend/config/env";
import { apiHandler } from "@/backend/infra/http";
import { driveConfigured, exportLogsToDrive } from "@/backend/integrations/drive";

export const dynamic = "force-dynamic";

/**
 * GET|POST /api/cron/export-logs — exporta os logs novos para o Google Drive.
 * Chamado por um agendador (Vercel Cron / cron do servidor) com  Authorization: Bearer <CRON_SECRET>.
 */
const handler = apiHandler("cron.export-logs", async (request) => {
  const secret = env.cronSecret;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const ok = !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) throw new AppError(401, "UNAUTHORIZED", "Acesso negado.");
  if (!driveConfigured()) throw new AppError(503, "DRIVE_NOT_CONFIGURED", "Google Drive não configurado.");
  return Response.json({ ok: true, ...(await exportLogsToDrive()) });
});

export const GET = handler;
export const POST = handler;
