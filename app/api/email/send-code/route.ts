import { apiHandler, requireLeadSession } from "@/app/lib/http";
import { clientIp, rateLimit } from "@/app/lib/rate-limit";
import { sendOtp } from "@/app/lib/services/otp";

export const dynamic = "force-dynamic";

/** POST /api/email/send-code — envia (ou reenvia) o OTP para o e-mail do lead da sessão. */
export const POST = apiHandler("email.send-code", async (request) => {
  rateLimit(`send-code:${clientIp(request)}`, 15, 10 * 60_000);
  const leadId = await requireLeadSession();
  const result = await sendOtp(leadId);
  return Response.json({
    email: result.email,
    expiresInSeconds: result.expiresInSeconds,
    resendInSeconds: result.resendInSeconds,
  });
});
