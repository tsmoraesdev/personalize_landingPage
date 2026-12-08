import { execute, query, queryOne, withTransaction } from "@/backend/infra/db";
import { createHash, randomUUID } from "node:crypto";
import { getProduct } from "@/shared/catalog";
import { AppError } from "@/backend/infra/errors";
import { logger } from "@/backend/infra/logger";
import { orderNumber } from "@/shared/format";
import { requireLead } from "@/backend/services/leads";
import { getGateway } from "@/backend/integrations/mercadopago";
import type { Order, OrderItem, OrderStatus } from "@/shared/types";

const COLUMNS =
  "id, public_id, lead_id, product_slug, product_name, amount_cents, status, mp_preference_id, mp_init_point, paid_at, confirmation_email_sent_at, created_at";

export async function getOrderByPublicId(publicId: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/i.test(publicId)) return null;
  return queryOne<Order>(`SELECT ${COLUMNS} FROM orders WHERE public_id = ?`, [publicId]);
}

export async function getOrderById(id: number): Promise<Order | null> {
  return queryOne<Order>(`SELECT ${COLUMNS} FROM orders WHERE id = ?`, [id]);
}

export async function getOrderItems(orderId: number): Promise<OrderItem[]> {
  return query<OrderItem>(
    "SELECT product_slug, product_name, unit_price_cents, quantity FROM order_items WHERE order_id = ? ORDER BY id",
    [orderId],
  );
}

export const MAX_ITEM_QUANTITY = 10;
export const MAX_CART_LINES = 10;

export type CartItemInput = { productSlug: string; quantity?: number };
export type CartLine = { slug: string; name: string; unitPriceCents: number; quantity: number };

/**
 * Valida o carrinho enviado pelo navegador e o transforma em linhas com preço do CATÁLOGO (RN08).
 * Slugs repetidos são somados; quantidade 1..10; no máximo 10 produtos diferentes.
 */
export function buildCart(input: string | CartItemInput[]): { lines: CartLine[]; totalCents: number } {
  const raw: CartItemInput[] = typeof input === "string" ? [{ productSlug: input, quantity: 1 }] : input;
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new AppError(400, "EMPTY_CART", "Seu carrinho está vazio.");
  }
  const merged = new Map<string, number>();
  for (const item of raw) {
    const slug = typeof item?.productSlug === "string" ? item.productSlug : "";
    const qty = item?.quantity ?? 1;
    if (!slug || !Number.isInteger(qty) || qty < 1 || qty > MAX_ITEM_QUANTITY) {
      throw new AppError(400, "INVALID_CART", `Quantidade inválida: use de 1 a ${MAX_ITEM_QUANTITY} unidades por produto.`);
    }
    merged.set(slug, (merged.get(slug) ?? 0) + qty);
  }
  if (merged.size > MAX_CART_LINES) {
    throw new AppError(400, "INVALID_CART", `O carrinho aceita até ${MAX_CART_LINES} produtos diferentes.`);
  }
  const lines: CartLine[] = [];
  for (const [slug, quantity] of merged) {
    const product = getProduct(slug);
    if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Um dos produtos do carrinho não foi encontrado.");
    if (quantity > MAX_ITEM_QUANTITY) {
      throw new AppError(400, "INVALID_CART", `Máximo de ${MAX_ITEM_QUANTITY} unidades por produto.`);
    }
    lines.push({ slug, name: product.name, unitPriceCents: product.priceCents, quantity });
  }
  lines.sort((a, b) => a.slug.localeCompare(b.slug));
  const totalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return { lines, totalCents };
}

/** Texto curto do pedido (listagens e e-mail): "Agenda X" ou "3 itens: Agenda X (2x), Agenda Y". */
export function summarizeCart(lines: CartLine[]): { slug: string; name: string } {
  const qty = lines.reduce((n, l) => n + l.quantity, 0);
  if (lines.length === 1 && qty === 1) return { slug: lines[0].slug, name: lines[0].name };
  const detail = lines.map((l) => (l.quantity > 1 ? `${l.name} (${l.quantity}x)` : l.name)).join(", ");
  const name = `${qty} itens: ${detail}`;
  return {
    slug: lines.length === 1 ? lines[0].slug : "carrinho",
    name: name.length > 160 ? `${name.slice(0, 157)}...` : name,
  };
}

const cartKey = (lines: CartLine[]) =>
  createHash("sha1").update(lines.map((l) => `${l.slug}:${l.quantity}`).join("|")).digest("hex");

const REUSE_WINDOW_MS = 24 * 60 * 60_000;

/**
 * RF13/RF15: cria o pedido e a preferência de pagamento no Mercado Pago.
 *
 * Regras:
 *  - RN01: o e-mail do lead precisa estar verificado;
 *  - RN08: o valor vem do catálogo do servidor — o navegador só informa produtos e quantidades;
 *  - clicar duas vezes não gera pedidos duplicados: um pedido PENDENTE recente com o mesmo
 *    carrinho (e mesmo valor) é reaproveitado.
 */
async function insertPendingOrder(
  leadId: number,
  lines: CartLine[],
  totalCents: number,
  key: string,
  summary: { slug: string; name: string },
  now: Date,
): Promise<{ orderId: number; publicId: string }> {
  const publicId = randomUUID();
  const orderId = await withTransaction(async (conn) => {
    const insert = await execute(
      "INSERT INTO orders (public_id, lead_id, product_slug, product_name, amount_cents, cart_key, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'PENDENTE', ?)",
      [publicId, leadId, summary.slug, summary.name, totalCents, key, now],
      conn,
    );
    for (const l of lines) {
      await execute(
        "INSERT INTO order_items (order_id, product_slug, product_name, unit_price_cents, quantity) VALUES (?, ?, ?, ?, ?)",
        [insert.insertId, l.slug, l.name, l.unitPriceCents, l.quantity],
        conn,
      );
    }
    return insert.insertId;
  });
  return { orderId, publicId };
}

/** O Pix vale 45 minutos; um pedido pendente só é reaproveitado nos primeiros 40. */
export const PIX_TTL_MS = 45 * 60_000;
const PIX_REUSE_MS = 40 * 60_000;

/**
 * Pedido para pagar com Pix: reaproveita o pedido PENDENTE do mesmo carrinho (se for recente) ou cria um novo.
 * Não cria link de pagamento do Mercado Pago. O valor sempre vem do catálogo do servidor (RN01, RN08).
 */
export async function findOrCreatePixOrder(leadId: number, cart: string | CartItemInput[], now: Date = new Date()) {
  const lead = await requireLead(leadId);
  if (!lead.email_verified) {
    throw new AppError(403, "EMAIL_NOT_VERIFIED", "Confirme seu e-mail com o código antes de pagar.");
  }
  const { lines, totalCents } = buildCart(cart);
  const key = cartKey(lines);
  const summary = summarizeCart(lines);

  const since = new Date(now.getTime() - PIX_REUSE_MS);
  const existing = await queryOne<Order>(
    `SELECT ${COLUMNS} FROM orders
     WHERE lead_id = ? AND cart_key = ? AND status = 'PENDENTE' AND amount_cents = ? AND created_at > ?
     ORDER BY id DESC LIMIT 1`,
    [leadId, key, totalCents, since],
  );
  if (existing) return { order: existing, lead, summary, created: false };

  const { orderId } = await insertPendingOrder(leadId, lines, totalCents, key, summary, now);
  await logger.info("order.created", "Pedido criado (Pix)", {
    orderId,
    order: orderNumber(orderId),
    items: lines.map((l) => `${l.slug}x${l.quantity}`),
    amountCents: totalCents,
  });
  const order = (await getOrderById(orderId)) as Order;
  return { order, lead, summary, created: true };
}

export async function createCheckout(leadId: number, cart: string | CartItemInput[], now: Date = new Date()) {
  const lead = await requireLead(leadId);
  if (!lead.email_verified) {
    throw new AppError(403, "EMAIL_NOT_VERIFIED", "Confirme seu e-mail com o código antes de pagar.");
  }

  const { lines, totalCents } = buildCart(cart);
  const key = cartKey(lines);
  const summary = summarizeCart(lines);

  const since = new Date(now.getTime() - REUSE_WINDOW_MS);
  const existing = await queryOne<Order>(
    `SELECT ${COLUMNS} FROM orders
     WHERE lead_id = ? AND cart_key = ? AND status = 'PENDENTE' AND amount_cents = ?
       AND mp_init_point IS NOT NULL AND created_at > ?
     ORDER BY id DESC LIMIT 1`,
    [leadId, key, totalCents, since],
  );
  if (existing) {
    return { order: existing, initPoint: existing.mp_init_point as string, reused: true };
  }

  const { orderId, publicId } = await insertPendingOrder(leadId, lines, totalCents, key, summary, now);

  try {
    const pref = await getGateway().createPreference({
      orderPublicId: publicId,
      title: summary.name,
      amountCents: totalCents,
      items: lines.map((l) => ({ id: l.slug, title: l.name, quantity: l.quantity, unitPriceCents: l.unitPriceCents })),
      payerName: lead.name,
      payerEmail: lead.email,
    });
    await execute("UPDATE orders SET mp_preference_id = ?, mp_init_point = ? WHERE id = ?", [pref.id, pref.initPoint, orderId]);
    await logger.info("order.created", "Pedido criado", {
      orderId,
      order: orderNumber(orderId),
      items: lines.map((l) => `${l.slug}x${l.quantity}`),
      amountCents: totalCents,
    });
    const order = (await getOrderById(orderId)) as Order;
    return { order, initPoint: pref.initPoint, reused: false };
  } catch (err) {
    // O cliente não chegou a ter um link de pagamento: o pedido é encerrado.
    await execute("UPDATE orders SET status = 'CANCELADO' WHERE id = ?", [orderId]);
    if (err instanceof AppError) throw err;
    await logger.error("order.preference_failed", "Falha ao criar preferência no Mercado Pago", { orderId, error: err });
    throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "Não foi possível iniciar o pagamento agora. Tente novamente em instantes.");
  }
}

export type OrderRow = Order & { lead_name: string; lead_email: string; lead_whatsapp: string };

/** RF20: pedidos com dados do cliente, para a área administrativa. */
export async function listOrders(limit = 200): Promise<OrderRow[]> {
  return query<OrderRow>(
    `SELECT o.id, o.public_id, o.lead_id, o.product_slug, o.product_name, o.amount_cents, o.status,
            o.mp_preference_id, o.mp_init_point, o.paid_at, o.confirmation_email_sent_at, o.created_at,
            l.name AS lead_name, l.email AS lead_email, l.whatsapp AS lead_whatsapp
     FROM orders o JOIN leads l ON l.id = o.lead_id
     ORDER BY o.created_at DESC, o.id DESC LIMIT ?`,
    [limit],
  );
}

export const isFinal = (s: OrderStatus) => s === "PAGO" || s === "CANCELADO";
