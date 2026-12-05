import { execute, queryOne, withTransaction } from "@/backend/infra/db";
import { orderNumber } from "@/shared/format";
import { logger } from "@/backend/infra/logger";
import { ensureConfirmationEmail } from "@/backend/services/confirmation";
import { getGateway, type MpPayment } from "@/backend/integrations/mercadopago";
import { getOrderByPublicId } from "@/backend/services/orders";
import type { Order, OrderStatus } from "@/shared/types";

export type NotificationResult =
  | { result: "processed"; orderId: number; orderStatus: OrderStatus }
  | { result: "duplicate" }
  | { result: "ignored"; reason: string };

/**
 * Decide o novo status do pedido a partir do status do pagamento no Mercado Pago (RF14/RF18).
 *  - approved                      -> PAGO
 *  - cancelled / expired           -> CANCELADO (se ainda PENDENTE)
 *  - pending / in_process / rejected -> continua PENDENTE (o cliente pode tentar outro meio de pagamento)
 *  - refunded / charged_back       -> não altera o pedido; apenas registra (alerta para o lojista)
 */
export function nextOrderStatus(current: OrderStatus, mpStatus: string): OrderStatus {
  if (mpStatus === "approved") return "PAGO";
  if ((mpStatus === "cancelled" || mpStatus === "expired") && current === "PENDENTE") return "CANCELADO";
  return current;
}

/**
 * RF17/RF18: processa uma notificação de pagamento.
 *  1. consulta o pagamento na API do Mercado Pago (nunca confia no corpo da notificação — RN06);
 *  2. registra o evento de forma idempotente (RN07);
 *  3. confere pedido e valor (RN08);
 *  4. atualiza o pedido e envia a confirmação (RN09).
 * Lança erro em falhas transitórias para que o Mercado Pago tente novamente.
 */
export async function processPaymentNotification(mpPaymentId: string, rawBody?: unknown, now: Date = new Date()): Promise<NotificationResult> {
  const payment = await getGateway().getPayment(mpPaymentId);
  if (!payment) {
    await logger.warn("webhook.unknown_payment", "Pagamento não encontrado no Mercado Pago", { mpPaymentId });
    return { result: "ignored", reason: "payment_not_found" };
  }

  const eventKey = `payment:${payment.id}:${payment.status}`.slice(0, 120);
  const inserted = await execute("INSERT IGNORE INTO webhook_events (event_key, payload, received_at) VALUES (?, ?, ?)", [
    eventKey,
    JSON.stringify({ notification: rawBody ?? null, payment }),
    now,
  ]);
  if (inserted.affectedRows === 0) {
    const ev = await queryOne<{ processed_at: Date | null }>("SELECT processed_at FROM webhook_events WHERE event_key = ?", [eventKey]);
    if (ev?.processed_at) {
      await logger.debug("webhook.duplicate", "Notificação repetida ignorada", { eventKey });
      return { result: "duplicate" };
    }
    // evento recebido, porém não concluído (falha anterior): reprocessa
  }

  const outcome = await applyPayment(payment, now);
  await execute("UPDATE webhook_events SET processed_at = ? WHERE event_key = ?", [now, eventKey]);
  return outcome;
}

async function applyPayment(payment: MpPayment, now: Date): Promise<NotificationResult> {
  const order = payment.externalReference ? await getOrderByPublicId(payment.externalReference) : null;
  if (!order) {
    await logger.warn("webhook.order_not_found", "Pagamento sem pedido correspondente", {
      mpPaymentId: payment.id,
      externalReference: payment.externalReference,
    });
    return { result: "ignored", reason: "order_not_found" };
  }

  // RN08: o valor/moeda pagos precisam bater com o que o servidor registrou no pedido.
  const amountMatches = payment.amountCents === order.amount_cents && (!payment.currency || payment.currency === "BRL");
  if (!amountMatches && payment.status === "approved") {
    await logger.error("webhook.amount_mismatch", "Valor do pagamento diferente do pedido", {
      orderId: order.id,
      expectedCents: order.amount_cents,
      paidCents: payment.amountCents,
      currency: payment.currency,
      mpPaymentId: payment.id,
    });
    await savePayment(order, payment);
    return { result: "ignored", reason: "amount_mismatch" };
  }

  const finalStatus = await withTransaction<OrderStatus>(async (conn) => {
    await execute(
      `INSERT INTO payments (order_id, mp_payment_id, status, status_detail, amount_cents, payment_method, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), status_detail = VALUES(status_detail), payment_method = VALUES(payment_method)`,
      [order.id, payment.id, payment.status, payment.statusDetail ?? null, payment.amountCents, payment.paymentMethod ?? null, now],
      conn,
    );

    const current = (await queryOne<{ status: OrderStatus }>("SELECT status FROM orders WHERE id = ? FOR UPDATE", [order.id], conn))
      ?.status as OrderStatus;
    const target = nextOrderStatus(current, payment.status);

    if (target !== current) {
      // UPDATE condicional: a transição só acontece uma vez, mesmo com notificações simultâneas.
      await execute(
        "UPDATE orders SET status = ?, paid_at = IF(? = 'PAGO', COALESCE(paid_at, ?), paid_at) WHERE id = ? AND status = ?",
        [target, target, now, order.id, current],
        conn,
      );
      await logger.info("order.status_changed", `Pedido ${current} -> ${target}`, {
        orderId: order.id,
        order: orderNumber(order.id),
        from: current,
        to: target,
        mpPaymentId: payment.id,
        mpStatus: payment.status,
      });
    }
    return target;
  });

  if (payment.status === "refunded" || payment.status === "charged_back") {
    await logger.warn("webhook.refund", "Pagamento estornado/contestado — verificar manualmente", {
      orderId: order.id,
      mpPaymentId: payment.id,
      mpStatus: payment.status,
    });
  }

  // RN09: e-mail só depois de o pedido estar PAGO (e uma única vez).
  if (finalStatus === "PAGO") await ensureConfirmationEmail(order.id, now);

  return { result: "processed", orderId: order.id, orderStatus: finalStatus };
}

async function savePayment(order: Order, payment: MpPayment) {
  await execute(
    `INSERT INTO payments (order_id, mp_payment_id, status, status_detail, amount_cents, payment_method)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = VALUES(status), status_detail = VALUES(status_detail)`,
    [order.id, payment.id, payment.status, payment.statusDetail ?? null, payment.amountCents, payment.paymentMethod ?? null],
  );
}
