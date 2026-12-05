import { execute, queryOne } from "@/backend/infra/db";
import { formatPrice, orderNumber } from "@/shared/format";
import { whatsappOrderLink } from "@/shared/site";
import { logger } from "@/backend/infra/logger";
import { maskEmail } from "@/shared/validation";
import { getLeadById } from "@/backend/services/leads";
import { emailLayout, escapeHtml, sendMail } from "@/backend/integrations/mail";
import { getOrderById, getOrderItems } from "@/backend/services/orders";
import { buildReceiptPdf } from "@/backend/integrations/pdf";
import type { Lead, Order, OrderItem } from "@/shared/types";

const fmtDate = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" }).format(d);

export function buildConfirmationEmail(order: Order, lead: Lead, items: OrderItem[] = []) {
  const number = orderNumber(order.id);
  const total = formatPrice(order.amount_cents);
  const paidAt = order.paid_at ? fmtDate(order.paid_at) : "";
  const whats = whatsappOrderLink(number, order.product_name, order.amount_cents);
  const firstName = lead.name.split(" ")[0];

  const itemLine = (i: OrderItem) => `${i.quantity}x ${i.product_name} — ${formatPrice(i.unit_price_cents * i.quantity)}`;
  const itemsText = items.length ? items.map((i) => `  - ${itemLine(i)}`).join("\n") : `  - ${order.product_name}`;
  const itemsHtml = (items.length ? items.map(itemLine) : [order.product_name])
    .map((l) => `<div style="padding:2px 0;color:#f7f4ff">${escapeHtml(l)}</div>`)
    .join("");

  const row = (k: string, v: string) =>
    `<tr><td style="padding:6px 0;color:#8a85a8">${k}</td><td style="padding:6px 0;text-align:right;color:#f7f4ff"><strong>${escapeHtml(v)}</strong></td></tr>`;

  return {
    subject: `Pedido ${number} confirmado — obrigado pela compra!`,
    text: [
      `Olá, ${firstName}! Recebemos o pagamento do seu pedido.`,
      "",
      `Pedido: ${number}`,
      "Itens:",
      itemsText,
      `Total: ${total}`,
      `Data do pagamento: ${paidAt}`,
      `Situação do pagamento: ${order.status}`,
      "",
      "O comprovante em PDF está em anexo.",
      `Quer uma personalização específica? Fale com a gente: ${whats}`,
      "",
      "Personalize",
    ].join("\n"),
    html: emailLayout(
      "Obrigado pela sua compra!",
      `<p>Olá, ${escapeHtml(firstName)}! Recebemos o pagamento do seu pedido.</p>
       <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;border-top:1px solid #302b4d;border-bottom:1px solid #302b4d">
         ${row("Pedido", number)}
         <tr><td style="padding:6px 0;color:#8a85a8;vertical-align:top">Itens</td><td style="padding:6px 0;text-align:right">${itemsHtml}</td></tr>
         ${row("Total", total)}${row("Data do pagamento", paidAt)}${row("Situação do pagamento", order.status)}
       </table>
       <p>O comprovante em PDF está anexado a este e-mail.</p>
       <p><a href="${escapeHtml(whats)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#74e6ff;color:#0d0b1d;text-decoration:none;font-weight:bold">Quero uma personalização específica</a></p>`,
    ),
  };
}

/**
 * RF19/RN09: envia o e-mail de confirmação (com o PDF) UMA única vez, e somente para pedidos PAGO.
 * O "claim" atômico em confirmation_email_sent_at garante que notificações repetidas ou
 * concorrentes do webhook não gerem e-mails duplicados (RN07).
 * Retorna true se este processo enviou o e-mail.
 */
export async function ensureConfirmationEmail(orderId: number, now: Date = new Date()): Promise<boolean> {
  const claim = await execute(
    "UPDATE orders SET confirmation_email_sent_at = ? WHERE id = ? AND status = 'PAGO' AND confirmation_email_sent_at IS NULL",
    [now, orderId],
  );
  if (claim.affectedRows === 0) return false;

  try {
    const order = await getOrderById(orderId);
    const lead = order ? await getLeadById(order.lead_id) : null;
    if (!order || !lead) throw new Error(`Pedido ${orderId} sem lead associado`);

    const items = await getOrderItems(order.id);
    const pdf = await buildReceiptPdf(order, lead, items);
    await sendMail({
      to: lead.email,
      ...buildConfirmationEmail(order, lead, items),
      attachments: [{ filename: `comprovante-${orderNumber(order.id)}.pdf`, content: pdf, contentType: "application/pdf" }],
    });
    await logger.info("order.confirmation_sent", "E-mail de confirmação enviado", {
      orderId,
      order: orderNumber(orderId),
      email: maskEmail(lead.email),
    });
    return true;
  } catch (err) {
    // libera o claim para a próxima tentativa (o Mercado Pago reenvia o webhook em caso de erro 5xx)
    await execute("UPDATE orders SET confirmation_email_sent_at = NULL WHERE id = ?", [orderId]);
    await logger.error("order.confirmation_failed", "Falha ao enviar e-mail de confirmação", { orderId, error: err });
    throw err;
  }
}

export async function wasConfirmationSent(orderId: number): Promise<boolean> {
  const row = await queryOne<{ sent: Date | null }>("SELECT confirmation_email_sent_at AS sent FROM orders WHERE id = ?", [orderId]);
  return !!row?.sent;
}
