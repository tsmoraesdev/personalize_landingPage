import { execute, query, queryOne } from "../db";
import { randomUUID } from "node:crypto";
import { getProduct } from "../../data/products";
import { AppError } from "../errors";
import { logger } from "../logger";
import { orderNumber } from "../config";
import { requireLead } from "./leads";
import { getGateway } from "./mercadopago";
import type { Order, OrderStatus } from "../types";

const COLUMNS =
  "id, public_id, lead_id, product_slug, product_name, amount_cents, status, mp_preference_id, mp_init_point, paid_at, confirmation_email_sent_at, created_at";

export async function getOrderByPublicId(publicId: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/i.test(publicId)) return null;
  return queryOne<Order>(`SELECT ${COLUMNS} FROM orders WHERE public_id = ?`, [publicId]);
}

export async function getOrderById(id: number): Promise<Order | null> {
  return queryOne<Order>(`SELECT ${COLUMNS} FROM orders WHERE id = ?`, [id]);
}

const REUSE_WINDOW_MS = 24 * 60 * 60_000;

/**
 * RF13/RF15: cria o pedido e a preferência de pagamento no Mercado Pago.
 *
 * Regras:
 *  - RN01: o e-mail do lead precisa estar verificado;
 *  - RN08: o valor vem do catálogo do servidor — o navegador só informa o produto;
 *  - clicar duas vezes não gera pedidos duplicados: um pedido PENDENTE recente do mesmo
 *    produto (e mesmo valor) é reaproveitado.
 */
export async function createCheckout(leadId: number, productSlug: string, now: Date = new Date()) {
  const lead = await requireLead(leadId);
  if (!lead.email_verified) {
    throw new AppError(403, "EMAIL_NOT_VERIFIED", "Confirme seu e-mail com o código antes de pagar.");
  }

  const product = getProduct(productSlug);
  if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Produto não encontrado.");

  const since = new Date(now.getTime() - REUSE_WINDOW_MS);
  const existing = await queryOne<Order>(
    `SELECT ${COLUMNS} FROM orders
     WHERE lead_id = ? AND product_slug = ? AND status = 'PENDENTE' AND amount_cents = ?
       AND mp_init_point IS NOT NULL AND created_at > ?
     ORDER BY id DESC LIMIT 1`,
    [leadId, product.slug, product.priceCents, since],
  );
  if (existing) {
    return { order: existing, initPoint: existing.mp_init_point as string, reused: true };
  }

  const publicId = randomUUID();
  const insert = await execute(
    "INSERT INTO orders (public_id, lead_id, product_slug, product_name, amount_cents, status, created_at) VALUES (?, ?, ?, ?, ?, 'PENDENTE', ?)",
    [publicId, leadId, product.slug, product.name, product.priceCents, now],
  );
  const orderId = insert.insertId;

  try {
    const pref = await getGateway().createPreference({
      orderPublicId: publicId,
      title: product.name,
      amountCents: product.priceCents,
      payerName: lead.name,
      payerEmail: lead.email,
    });
    await execute("UPDATE orders SET mp_preference_id = ?, mp_init_point = ? WHERE id = ?", [pref.id, pref.initPoint, orderId]);
    await logger.info("order.created", "Pedido criado", {
      orderId,
      order: orderNumber(orderId),
      product: product.slug,
      amountCents: product.priceCents,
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
