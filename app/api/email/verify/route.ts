import { AppError } from "@/backend/infra/errors";
import { apiHandler, readJson, requireLeadSession } from "@/backend/infra/http";
import { clientIp, rateLimit } from "@/backend/infra/rate-limit";
import { verifyOtp } from "@/backend/services/otp";
import { validateOtpCode } from "@/shared/validation";

export const dynamic = "force-dynamic";

/** POST /api/email/verify — confere o OTP e marca o e-mail como verificado. */
export const POST = apiHandler("email.verify", async (request) => {
  rateLimit(`verify:${clientIp(request)}`, 30, 10 * 60_000);
  const leadId = await requireLeadSession();

  const parsed = validateOtpCode(await readJson(request));
  if (!parsed.ok) throw new AppError(400, "VALIDATION_ERROR", "Informe o código de 6 números.", { fields: parsed.errors });

  await verifyOtp(leadId, parsed.value.code);
  return Response.json({ emailVerified: true });
});
