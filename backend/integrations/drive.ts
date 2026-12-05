import { createSign } from "node:crypto";
import { execute, query } from "@/backend/infra/db";
import { env } from "@/backend/config/env";
import { logger } from "@/backend/infra/logger";

/**
 * Exporta os logs ainda não exportados (event_logs.exported_at IS NULL) para um arquivo .jsonl no Google Drive.
 * Autenticação (use UMA):
 *  A) OAuth da sua conta (recomendado para Gmail pessoal): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN
 *  B) Conta de serviço (precisa de Drive compartilhado): GOOGLE_SERVICE_ACCOUNT_JSON (JSON ou base64)
 * Sempre: GOOGLE_DRIVE_FOLDER_ID.
 */
export const driveConfigured = () =>
  Boolean(
    env.googleDriveFolderId &&
      ((env.googleClientId && env.googleClientSecret && env.googleRefreshToken) || env.googleServiceAccountJson),
  );

async function accessToken(): Promise<string> {
  if (env.googleRefreshToken) {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.googleClientId!,
        client_secret: env.googleClientSecret!,
        refresh_token: env.googleRefreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`Google OAuth falhou (${r.status})`);
    return ((await r.json()) as { access_token: string }).access_token;
  }
  const raw = env.googleServiceAccountJson!;
  const sa = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8")) as {
    client_email: string;
    private_key: string;
    token_uri?: string;
  };
  const aud = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const iat = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/drive", aud, iat, exp: iat + 3600 })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");
  const r = await fetch(aud, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Google (conta de serviço) falhou (${r.status})`);
  return ((await r.json()) as { access_token: string }).access_token;
}

export async function exportLogsToDrive(): Promise<{ fileName: string; rows: number; fileId?: string }> {
  const rows = await query<{ id: number; level: string; event: string; message: string; context: unknown; created_at: Date }>(
    "SELECT id, level, event, message, context, created_at FROM event_logs WHERE exported_at IS NULL ORDER BY id ASC LIMIT 5000",
  );
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const fileName = `personalize-logs-${stamp}.jsonl`;
  if (rows.length === 0) return { fileName, rows: 0 };

  const body = rows
    .map((r) => {
      let context: unknown = r.context;
      if (typeof context === "string") {
        try { context = JSON.parse(context); } catch { /* mantém texto */ }
      }
      return JSON.stringify({ id: Number(r.id), at: new Date(r.created_at).toISOString(), level: r.level, event: r.event, message: r.message, context: context ?? undefined });
    })
    .join("\n");

  const token = await accessToken();
  const boundary = `pz${Date.now().toString(16)}`;
  const meta = { name: fileName, parents: [env.googleDriveFolderId], mimeType: "application/x-ndjson" };
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/x-ndjson\r\n\r\n${body}\r\n--${boundary}--`;
  const resp = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
      body: multipart,
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!resp.ok) {
    await logger.error("logs.export_failed", "Falha ao enviar logs ao Google Drive", { status: resp.status, detail: (await resp.text()).slice(0, 300) });
    throw new Error(`Google Drive respondeu ${resp.status}`);
  }
  const ids = rows.map((r) => Number(r.id));
  await execute(`UPDATE event_logs SET exported_at = ? WHERE id IN (${ids.map(() => "?").join(",")})`, [new Date(), ...ids]);
  const file = (await resp.json()) as { id: string };
  await logger.info("logs.exported", "Logs exportados para o Google Drive", { fileName, rows: rows.length });
  return { fileName, rows: rows.length, fileId: file.id };
}
