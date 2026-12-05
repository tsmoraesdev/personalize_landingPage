import { apiHandler, readJson } from "@/backend/infra/http";
import { clientIp, rateLimit } from "@/backend/infra/rate-limit";
import { askAssistant } from "@/backend/services/assistant";
import { isAssistantConfigured } from "@/backend/integrations/llm";

export const dynamic = "force-dynamic";

/** GET /api/assistant — informa se o atendente está ativo (o widget some se não estiver). */
export const GET = apiHandler("assistant.status", async () => Response.json({ enabled: isAssistantConfigured() }));

/** POST /api/assistant — { messages: [{role, content}] } → { reply } */
export const POST = apiHandler("assistant.ask", async (request) => {
  const ip = clientIp(request);
  rateLimit(`assistant:min:${ip}`, 6, 60_000);
  rateLimit(`assistant:hour:${ip}`, 40, 60 * 60_000);
  const body = (await readJson(request)) as { messages?: unknown };
  const reply = await askAssistant(body?.messages);
  return Response.json({ reply });
});
