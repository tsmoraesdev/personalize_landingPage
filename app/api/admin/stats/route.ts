import { apiHandler, requireAdmin } from "@/backend/infra/http";
import { getDashboardStats } from "@/backend/services/admin";

export const dynamic = "force-dynamic";

/** GET /api/admin/stats — indicadores e séries do dashboard (somente administrador). */
export const GET = apiHandler("admin.stats", async (request) => {
  await requireAdmin();
  const raw = Number(new URL(request.url).searchParams.get("days") ?? 30);
  const days = Number.isInteger(raw) ? Math.min(Math.max(raw, 7), 90) : 30;
  return Response.json(await getDashboardStats(days));
});
