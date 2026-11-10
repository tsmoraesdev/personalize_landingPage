import { apiHandler, readJson, requireAdmin } from "@/app/lib/http";
import { AppError } from "@/app/lib/errors";
import { clientIp, rateLimit } from "@/app/lib/rate-limit";
import { setLeadSession } from "@/app/lib/session";
import { listLeads, upsertLead } from "@/app/lib/services/leads";
import { validateLead } from "@/app/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/leads — cadastra o lead e abre a sessão do comprador. */
export const POST = apiHandler("leads.create", async (request) => {
  rateLimit(`leads:${clientIp(request)}`, 10, 10 * 60_000);

  const parsed = validateLead(await readJson(request));
  if (!parsed.ok) {
    throw new AppError(400, "VALIDATION_ERROR", "Confira os dados informados.", { fields: parsed.errors });
  }

  const { lead, created } = await upsertLead(parsed.value);
  await setLeadSession(lead.id);

  return Response.json(
    { lead: { name: lead.name, email: lead.email, whatsapp: lead.whatsapp, emailVerified: false } },
    { status: created ? 201 : 200 },
  );
});

/** GET /api/leads — lista de leads (somente administrador). */
export const GET = apiHandler("leads.list", async () => {
  await requireAdmin();
  const leads = await listLeads();
  return Response.json({
    leads: leads.map((l) => ({
      id: l.id,
      name: l.name,
      email: l.email,
      whatsapp: l.whatsapp,
      emailVerified: l.email_verified,
      createdAt: l.created_at,
    })),
  });
});
