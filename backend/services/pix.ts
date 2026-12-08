import { execute } from "@/backend/infra/db";
import { AppError } from "@/backend/infra/errors";
import { logger } from "@/backend/infra/logger";
import { getGateway } from "@/backend/integrations/mercadopago";
import { findOrCreatePixOrder, PIX_TTL_MS, type CartItemInput } from "@/backend/services/orders";
import { orderNumber } from "@/shared/format";
import { normalizeCpf } from "@/shared/validation";

/** "Maria da Silva" -> { first: "Maria", last: "da Silva" } */
function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/);
  return { first: parts[0] || "Cliente", last: parts.slice(1).join(" ") || "Personalize" };
}

/**
 * Cria (ou retoma) o pagamento Pix do carrinho e devolve o QR Code.
 * O pedido só vira PAGO quando o Mercado Pago avisa o servidor pelo webhook (RF17); esta função nunca altera o status.
 * O CPF é enviado ao Mercado Pago e descartado: não é gravado no banco nem em log.
 */
export async function createPixCheckout(leadId: number, cart: string | CartItemInput[], cpfRaw: string, now: Date = new Date()) {
  const cpf = normalizeCpf(cpfRaw);
  if (!cpf) throw new AppError(400, "VALIDATION_ERROR", "Informe um CPF válido.", { fields: { cpf: "CPF inválido." } });

  const { order, lead, summary, created } = await findOrCreatePixOrder(leadId, cart, now);
  const expiresAt = new Date(new Date(order.created_at).getTime() + PIX_TTL_MS);
  const { first, last } = splitName(lead.name);

  try {
    const pix = await getGateway().createPixPayment({
      orderPublicId: order.public_id,
      amountCents: order.amount_cents,
      description: summary.name,
      payerEmail: lead.email,
      payerFirstName: first,
      payerLastName: last,
      payerCpf: cpf,
      expiresAt,
    });
    await logger.info("order.pix_created", "Pix gerado", { orderId: order.id, order: orderNumber(order.id), mpPaymentId: pix.paymentId });
    return {
      order,
      pix: { qrCode: pix.qrCode, qrCodeBase64: pix.qrCodeBase64, expiresAt: expiresAt.toISOString() },
    };
  } catch (err) {
    // Pedido novo sem Pix gerado: o cliente não tem como pagar, então ele é encerrado.
    if (created) await execute("UPDATE orders SET status = 'CANCELADO' WHERE id = ? AND status = 'PENDENTE'", [order.id]);
    if (err instanceof AppError) throw err;
    await logger.error("order.pix_failed", "Falha ao criar o Pix no Mercado Pago", { orderId: order.id, error: err });
    throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "Não foi possível gerar o Pix agora. Tente novamente em instantes.");
  }
}
