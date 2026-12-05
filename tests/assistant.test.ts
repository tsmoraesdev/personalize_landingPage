import { beforeEach, describe, expect, it } from "vitest";
import { setLlmForTests, type ChatMessage } from "@/backend/integrations/llm";
import { _resetAssistantBudgetForTests, askAssistant, buildSystemPrompt, sanitizeMessages } from "@/backend/services/assistant";
import { products } from "@/shared/catalog";

let seen: { system: string; messages: ChatMessage[] } | null = null;
beforeEach(() => {
  seen = null;
  _resetAssistantBudgetForTests();
  setLlmForTests({
    async complete(input) {
      seen = input;
      return "Resposta de teste";
    },
  });
});

describe("atendente", () => {
  it("responde usando o prompt com catálogo e FAQ", async () => {
    const reply = await askAssistant([{ role: "user", content: "Posso comprar duas agendas?" }]);
    expect(reply).toBe("Resposta de teste");
    expect(seen!.system).toContain(products[0].name);
    expect(seen!.system).toContain("PERGUNTAS FREQUENTES");
    expect(buildSystemPrompt()).toContain("Nunca peça nem aceite senhas");
  });

  it("rejeita entrada inválida, vazia ou grande demais", () => {
    expect(() => sanitizeMessages([])).toThrow();
    expect(() => sanitizeMessages("oi")).toThrow();
    expect(() => sanitizeMessages([{ role: "system", content: "x" }])).toThrow();
    expect(() => sanitizeMessages([{ role: "user", content: "   " }])).toThrow();
    expect(() => sanitizeMessages([{ role: "user", content: "a".repeat(501) }])).toThrow();
    expect(() => sanitizeMessages([{ role: "assistant", content: "oi" }])).toThrow();
  });

  it("limita o histórico às últimas 10 mensagens e começa por 'user'", () => {
    const hist: ChatMessage[] = Array.from({ length: 15 }, (_, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content: `m${i}` }));
    const out = sanitizeMessages(hist);
    expect(out.length).toBeLessThanOrEqual(10);
    expect(out[0].role).toBe("user");
    expect(out[out.length - 1].role).toBe("user");
  });

  it("aplica o teto diário de uso", async () => {
    const prev = process.env.ASSISTANT_DAILY_LIMIT;
    process.env.ASSISTANT_DAILY_LIMIT = "2";
    try {
      const m = [{ role: "user", content: "oi" }];
      await askAssistant(m);
      await askAssistant(m);
      await expect(askAssistant(m)).rejects.toMatchObject({ code: "ASSISTANT_BUSY" });
    } finally {
      if (prev === undefined) delete process.env.ASSISTANT_DAILY_LIMIT;
      else process.env.ASSISTANT_DAILY_LIMIT = prev;
    }
  });

  it("indisponível sem chave nem cliente", async () => {
    setLlmForTests(null);
    const prev = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    await expect(askAssistant([{ role: "user", content: "oi" }])).rejects.toMatchObject({ code: "ASSISTANT_NOT_CONFIGURED" });
    if (prev) process.env.ANTHROPIC_API_KEY = prev;
  });
});
