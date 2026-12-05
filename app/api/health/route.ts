import { query } from "@/backend/infra/db";

export const dynamic = "force-dynamic";

const startedAt = Date.now();

/** GET /api/health — verificação de saúde (usada pelo Docker HEALTHCHECK e pelo monitoramento). */
export async function GET() {
  try {
    await query("SELECT 1");
    return Response.json({ status: "ok", db: "up", uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) });
  } catch {
    return Response.json({ status: "degraded", db: "down" }, { status: 503 });
  }
}
