import { env } from "@/backend/config/env";

// Evita spam: o mesmo alerta (mesma chave) só é enviado uma vez por minuto por processo.
const lastSent = new Map<string, number>();
const DEDUPE_MS = 60_000;

export type DiscordAlert = {
  title: string;
  description?: string;
  fields?: Record<string, string>;
  dedupeKey?: string;
};

/** Envia um alerta para o canal do Discord. Nunca lança erro (alerta não pode derrubar a requisição). */
export async function sendDiscordAlert(alert: DiscordAlert): Promise<boolean> {
  const url = env.discordWebhookUrl;
  if (!url) return false;

  const key = alert.dedupeKey ?? alert.title;
  const now = Date.now();
  const previous = lastSent.get(key);
  if (previous && now - previous < DEDUPE_MS) return false;
  lastSent.set(key, now);

  const trunc = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Personalize Alerts",
        embeds: [
          {
            title: trunc(`🚨 ${alert.title}`, 250),
            description: alert.description ? trunc(alert.description, 1800) : undefined,
            color: 0xe5484d,
            timestamp: new Date().toISOString(),
            footer: { text: env.isProd ? "produção" : "desenvolvimento" },
            fields: Object.entries(alert.fields ?? {})
              .slice(0, 10)
              .map(([name, value]) => ({ name: trunc(name, 250), value: trunc(value || "-", 1000), inline: true })),
          },
        ],
      }),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function _resetDiscordDedupeForTests() {
  lastSent.clear();
}
