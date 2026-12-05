import { createHash, timingSafeEqual } from "node:crypto";
import { query, queryOne } from "@/backend/infra/db";
import { env } from "@/backend/config/env";
import type { DayPoint } from "@/shared/types";

export type { DayPoint };

/** Fuso do negócio (Parintins/AM, UTC-4, sem horário de verão). Os dados ficam em UTC no banco. */
export const BUSINESS_TZ = "America/Manaus";
const BUSINESS_UTC_OFFSET_HOURS = -4;

/** Compara a senha em tempo constante (hash antes para igualar o tamanho). */
export function checkAdminPassword(input: string, expected = env.adminPassword): boolean {
  if (!expected) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}


export type DashboardStats = {
  totals: {
    leads: number;
    leadsVerified: number;
    orders: number;
    ordersPending: number;
    ordersPaid: number;
    ordersCancelled: number;
    revenueCents: number;
    averageTicketCents: number;
    conversionPct: number; // pedidos pagos / leads
  };
  funnel: { label: string; value: number }[];
  byProduct: { product: string; paid: number; revenueCents: number }[];
  daily: DayPoint[];
  errors24h: number;
};

type CountRow = { c: number | string | null };
const num = (v: unknown) => Number(v ?? 0);

/** Lista de dias (YYYY-MM-DD) no fuso do negócio, do mais antigo ao de hoje. */
export function lastDays(days: number, now = new Date()): string[] {
  const local = new Date(now.getTime() + BUSINESS_UTC_OFFSET_HOURS * 3_600_000);
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - i));
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

const DAY_EXPR = (col: string) => `DATE_FORMAT(DATE_ADD(${col}, INTERVAL ${BUSINESS_UTC_OFFSET_HOURS} HOUR), '%Y-%m-%d')`;

export async function getDashboardStats(days = 30, now = new Date()): Promise<DashboardStats> {
  const [leads, verified, orderAgg, byProduct, leadDaily, orderDaily, paidDaily, errors] = await Promise.all([
    queryOne<CountRow>("SELECT COUNT(*) AS c FROM leads"),
    queryOne<CountRow>("SELECT COUNT(*) AS c FROM leads WHERE email_verified = 1"),
    query<{ status: string; c: number; total: number | null }>(
      "SELECT status, COUNT(*) AS c, COALESCE(SUM(amount_cents), 0) AS total FROM orders GROUP BY status",
    ),
    query<{ product_name: string; c: number; total: number }>(
      `SELECT product_name, COUNT(*) AS c, COALESCE(SUM(amount_cents), 0) AS total
       FROM orders WHERE status = 'PAGO' GROUP BY product_name ORDER BY total DESC`,
    ),
    query<{ day: string; c: number }>(
      `SELECT ${DAY_EXPR("created_at")} AS day, COUNT(*) AS c FROM leads
       WHERE created_at >= DATE_SUB(?, INTERVAL ? DAY) GROUP BY day`,
      [now, days + 1],
    ),
    query<{ day: string; c: number }>(
      `SELECT ${DAY_EXPR("created_at")} AS day, COUNT(*) AS c FROM orders
       WHERE created_at >= DATE_SUB(?, INTERVAL ? DAY) GROUP BY day`,
      [now, days + 1],
    ),
    query<{ day: string; c: number; total: number }>(
      `SELECT ${DAY_EXPR("paid_at")} AS day, COUNT(*) AS c, COALESCE(SUM(amount_cents), 0) AS total FROM orders
       WHERE status = 'PAGO' AND paid_at >= DATE_SUB(?, INTERVAL ? DAY) GROUP BY day`,
      [now, days + 1],
    ),
    queryOne<CountRow>("SELECT COUNT(*) AS c FROM event_logs WHERE level = 'error' AND created_at >= DATE_SUB(?, INTERVAL 1 DAY)", [now]),
  ]);

  const by = (s: string) => orderAgg.find((r) => r.status === s);
  const ordersPaid = num(by("PAGO")?.c);
  const ordersPending = num(by("PENDENTE")?.c);
  const ordersCancelled = num(by("CANCELADO")?.c);
  const orders = ordersPaid + ordersPending + ordersCancelled;
  const revenueCents = num(by("PAGO")?.total);
  const leadsTotal = num(leads?.c);
  const leadsVerified = num(verified?.c);

  const leadMap = new Map(leadDaily.map((r) => [r.day, num(r.c)]));
  const orderMap = new Map(orderDaily.map((r) => [r.day, num(r.c)]));
  const paidMap = new Map(paidDaily.map((r) => [r.day, r]));

  return {
    totals: {
      leads: leadsTotal,
      leadsVerified,
      orders,
      ordersPending,
      ordersPaid,
      ordersCancelled,
      revenueCents,
      averageTicketCents: ordersPaid ? Math.round(revenueCents / ordersPaid) : 0,
      conversionPct: leadsTotal ? Math.round((ordersPaid / leadsTotal) * 1000) / 10 : 0,
    },
    funnel: [
      { label: "Leads", value: leadsTotal },
      { label: "E-mail verificado", value: leadsVerified },
      { label: "Pedidos criados", value: orders },
      { label: "Pedidos pagos", value: ordersPaid },
    ],
    byProduct: byProduct.map((r) => ({ product: r.product_name, paid: num(r.c), revenueCents: num(r.total) })),
    daily: lastDays(days, now).map((day) => ({
      day,
      leads: leadMap.get(day) ?? 0,
      orders: orderMap.get(day) ?? 0,
      paid: num(paidMap.get(day)?.c),
      revenueCents: num(paidMap.get(day)?.total),
    })),
    errors24h: num(errors?.c),
  };
}

export type LogRow = { id: number; level: string; event: string; message: string; created_at: Date };

export async function listRecentLogs(limit = 100, level?: string): Promise<LogRow[]> {
  const filter = level && ["debug", "info", "warn", "error"].includes(level) ? "WHERE level = ?" : "";
  return query<LogRow>(
    `SELECT id, level, event, message, created_at FROM event_logs ${filter} ORDER BY id DESC LIMIT ?`,
    filter ? [level, limit] : [limit],
  );
}

/** Escapa um valor para CSV (RFC 4180) e neutraliza "injeção de fórmula" do Excel/Sheets. */
export function csvCell(value: unknown): string {
  let s = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return `﻿${[header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
