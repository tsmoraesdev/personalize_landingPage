import { env } from "@/backend/config/env";
import { AppError } from "@/backend/infra/errors";

// Adaptador do provedor de IA (Anthropic Messages API) atrás de uma interface,
// para trocar de provedor ou usar um falso nos testes.

export type ChatMessage = { role: "user" | "assistant"; content: string };

export interface LlmClient {
  complete(input: { system: string; messages: ChatMessage[]; maxTokens: number }): Promise<string>;
}

let override: LlmClient | null = null;
export function setLlmForTests(client: LlmClient | null) {
  override = client;
}

const anthropic: LlmClient = {
  async complete({ system, messages, maxTokens }) {
    const key = env.anthropicApiKey;
    if (!key) throw new AppError(503, "ASSISTANT_NOT_CONFIGURED", "O atendente está indisponível no momento.");

    let res: Response;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: env.assistantModel, max_tokens: maxTokens, system, messages }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new AppError(502, "ASSISTANT_UNAVAILABLE", "Não consegui responder agora. Tente novamente em instantes.");
    }
    if (!res.ok) {
      throw new AppError(502, "ASSISTANT_UNAVAILABLE", "Não consegui responder agora. Tente novamente em instantes.", {
        upstreamStatus: res.status,
      });
    }
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    return (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim();
  },
};

export const llm = (): LlmClient => override ?? anthropic;
export const isAssistantConfigured = () => override !== null || Boolean(env.anthropicApiKey);
