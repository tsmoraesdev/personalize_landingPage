import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "@/backend/config/env";

// Sessões em cookie assinado (HMAC-SHA256), httpOnly. Não guardamos nada sensível dentro dele.

export const LEAD_COOKIE = "pz_lead";
export const ADMIN_COOKIE = "pz_admin";

type Payload = { sub: string; exp: number };

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

function sign(data: string): string {
  return createHmac("sha256", env.sessionSecret).update(data).digest("base64url");
}

export function createToken(sub: string, ttlSeconds: number, now = Date.now()): string {
  const payload: Payload = { sub, exp: Math.floor(now / 1000) + ttlSeconds };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifyToken(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = Buffer.from(sign(body));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (typeof payload.sub !== "string" || typeof payload.exp !== "number") return null;
    if (payload.exp * 1000 < now) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

const baseCookie = () => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: "lax" as const,
  path: "/",
});

const LEAD_TTL = 60 * 60 * 2; // 2h
const ADMIN_TTL = 60 * 60 * 8; // 8h

export async function setLeadSession(leadId: number) {
  const store = await cookies();
  store.set(LEAD_COOKIE, createToken(`lead:${leadId}`, LEAD_TTL), { ...baseCookie(), maxAge: LEAD_TTL });
}

export async function getLeadSession(): Promise<number | null> {
  const store = await cookies();
  const sub = verifyToken(store.get(LEAD_COOKIE)?.value);
  if (!sub?.startsWith("lead:")) return null;
  const id = Number(sub.slice(5));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function setAdminSession() {
  const store = await cookies();
  store.set(ADMIN_COOKIE, createToken("admin", ADMIN_TTL), { ...baseCookie(), maxAge: ADMIN_TTL });
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return verifyToken(store.get(ADMIN_COOKIE)?.value) === "admin";
}
