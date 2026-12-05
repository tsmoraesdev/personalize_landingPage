import { apiHandler } from "@/backend/infra/http";
import { clearAdminSession } from "@/backend/infra/session";

export const dynamic = "force-dynamic";

export const POST = apiHandler("admin.logout", async () => {
  await clearAdminSession();
  return Response.json({ ok: true });
});
