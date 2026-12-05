import PDFDocument from "pdfkit";
import { formatPrice, orderNumber } from "@/shared/format";
import type { Lead, Order, OrderItem } from "@/shared/types";

const fmtDate = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" }).format(d);

/** RF19 / entregável 23: comprovante do pedido em PDF (não é nota fiscal). */
export function buildReceiptPdf(order: Order, lead: Pick<Lead, "name" | "email">, items: OrderItem[] = []): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 56,
      info: { Title: `Comprovante ${orderNumber(order.id)}`, Author: "Personalize" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const purple = "#6d4fd6";
    const grey = "#555566";

    doc.rect(0, 0, doc.page.width, 8).fill(purple);

    doc.fillColor(purple).font("Helvetica-Bold").fontSize(11).text("PERSONALIZE", 56, 48, { characterSpacing: 3 });
    doc.fillColor("#111").fontSize(24).text("Comprovante de pedido", 56, 70);
    doc.moveDown(0.3).fillColor(grey).font("Helvetica").fontSize(11).text(`Pedido ${orderNumber(order.id)}`);

    doc.moveDown(1.5);
    const rows: Array<[string, string]> = [
      ["Situação do pagamento", order.status],
      ["Total", formatPrice(order.amount_cents)],
      ["Data do pedido", fmtDate(order.created_at)],
      ["Data do pagamento", order.paid_at ? fmtDate(order.paid_at) : "—"],
      ["Cliente", lead.name],
      ["E-mail", lead.email],
    ];

    for (const [label, value] of rows) {
      const y = doc.y;
      doc.fillColor(grey).font("Helvetica").fontSize(10).text(label.toUpperCase(), 56, y, { width: 170, characterSpacing: 0.5 });
      doc
        .fillColor(label === "Situação do pagamento" && value === "PAGO" ? "#12803c" : "#111")
        .font(label === "Total" || label === "Situação do pagamento" ? "Helvetica-Bold" : "Helvetica")
        .fontSize(12)
        .text(value, 230, y, { width: 300 });
      doc.moveDown(0.9);
      doc.moveTo(56, doc.y - 6).lineTo(doc.page.width - 56, doc.y - 6).strokeColor("#e4e2ee").lineWidth(0.5).stroke();
    }

    // itens do pedido (carrinho)
    doc.moveDown(1);
    doc.fillColor(purple).font("Helvetica-Bold").fontSize(10).text("ITENS DO PEDIDO", 56, doc.y, { characterSpacing: 0.5 });
    doc.moveDown(0.6);
    const list = items.length
      ? items
      : [{ product_slug: order.product_slug, product_name: order.product_name, unit_price_cents: order.amount_cents, quantity: 1 }];
    for (const it of list) {
      const y = doc.y;
      doc.fillColor("#111").font("Helvetica").fontSize(11).text(`${it.quantity}x ${it.product_name}`, 56, y, { width: 330 });
      doc.font("Helvetica-Bold").text(formatPrice(it.unit_price_cents * it.quantity), 400, y, { width: doc.page.width - 456, align: "right" });
      doc.moveDown(0.7);
    }

    doc.moveDown(2);
    doc
      .fillColor(grey)
      .font("Helvetica")
      .fontSize(9)
      .text(
        "Este documento é um comprovante de compra e não substitui nota fiscal. " +
          "Guarde o número do pedido para qualquer atendimento.",
        56,
        doc.y,
        { width: doc.page.width - 112 },
      );

    doc.end();
  });
}
