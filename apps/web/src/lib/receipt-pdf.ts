import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ReceiptPdfData } from "@/lib/storefront";

const BRAND = rgb(0 / 255, 115 / 255, 170 / 255); // #0073AA
const INK = rgb(25 / 255, 30 / 255, 35 / 255); // #191E23
const MUTED = rgb(0.42, 0.44, 0.47);
const LIGHT = rgb(0.94, 0.94, 0.945); // #F0F0F1

function money(n: number): string {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const whole = Math.round(abs).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}UGX ${whole}`;
}

function dateOnly(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" });
}

export async function buildReceiptPdf(data: ReceiptPdfData): Promise<Uint8Array> {
  const { receipt, order, customer } = data;

  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4 portrait
  const { width, height } = page.getSize();

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const margin = 48;
  let y = height - 56;

  // Accent bar + wordmark
  page.drawRectangle({ x: margin, y: height - 70, width: 6, height: 22, color: BRAND });
  page.drawText("DEBENOX COFFEE", { x: margin + 14, y: height - 60, size: 20, font: bold, color: INK });
  page.drawText("Payment Receipt", { x: margin, y: height - 86, size: 12, font: regular, color: MUTED });

  // Receipt meta (right aligned)
  const metaRight = width - margin;
  page.drawText(receipt.name, { x: metaRight - 90, y: height - 60, size: 11, font: bold, color: INK });
  page.drawText(`Date: ${dateOnly(receipt.payment_date)}`, {
    x: metaRight - 120,
    y: height - 76,
    size: 9,
    font: regular,
    color: MUTED,
  });

  y -= 116;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1, color: LIGHT });

  // Billed to
  y -= 26;
  page.drawText("BILLED TO", { x: margin, y, size: 8, font: bold, color: MUTED });
  y -= 16;
  page.drawText(customer.customer_name, { x: margin, y, size: 11, font: bold, color: INK });
  y -= 15;
  page.drawText(`Order reference: ${receipt.sales_order ?? order.name ?? "—"}`, {
    x: margin,
    y,
    size: 9,
    font: regular,
    color: MUTED,
  });
  if (customer.email) {
    y -= 13;
    page.drawText(customer.email, { x: margin, y, size: 9, font: regular, color: MUTED });
  }
  if (customer.mobile_no) {
    y -= 13;
    page.drawText(customer.mobile_no, { x: margin, y, size: 9, font: regular, color: MUTED });
  }

  // Items table header
  y -= 30;
  page.drawText("DESCRIPTION", { x: margin, y, size: 8, font: bold, color: MUTED });
  page.drawText("QTY", { x: 330, y, size: 8, font: bold, color: MUTED });
  page.drawText("UNIT PRICE", { x: 380, y, size: 8, font: bold, color: MUTED });
  page.drawText("AMOUNT", { x: width - margin - 70, y, size: 8, font: bold, color: MUTED });
  y -= 8;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1, color: LIGHT });

  // Items
  y -= 20;
  for (const item of order.items) {
    page.drawText(item.item_name, { x: margin, y, size: 9, font: regular, color: INK });
    page.drawText(String(item.qty), { x: 330, y, size: 9, font: regular, color: INK });
    page.drawText(money(item.rate), { x: 380, y, size: 9, font: regular, color: INK });
    page.drawText(money(item.amount), { x: width - margin - 70, y, size: 9, font: regular, color: INK });
    y -= 16;
  }

  // Totals
  y -= 14;
  const labelX = width - margin - 200;
  const valueX = width - margin - 70;
  const drawTotal = (label: string, value: string, opts?: { bold?: boolean; color?: ReturnType<typeof rgb> }) => {
    const font = opts?.bold ? bold : regular;
    page.drawText(label, { x: labelX, y, size: 9, font, color: MUTED });
    page.drawText(value, { x: valueX, y, size: 9, font, color: opts?.color ?? INK });
    y -= 15;
  };

  drawTotal("Subtotal", money(order.subtotal ?? 0));
  drawTotal(`VAT (${order.vat_rate ?? 18}%)`, money(order.vat_amount ?? 0));
  drawTotal("Charges", money(order.charges ?? 0));

  y -= 4;
  page.drawLine({ start: { x: labelX, y }, end: { x: width - margin, y }, thickness: 1, color: LIGHT });
  y -= 18;
  drawTotal("TOTAL", money(receipt.amount), { bold: true, color: BRAND });

  // Payment info
  y -= 24;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1, color: LIGHT });
  y -= 24;
  page.drawText("PAYMENT", { x: margin, y, size: 8, font: bold, color: MUTED });
  y -= 16;
  page.drawText(`Method: ${receipt.payment_method ?? "—"}`, { x: margin, y, size: 9, font: regular, color: INK });
  y -= 14;
  page.drawText(`Reference: ${receipt.pesapal_reference ?? "—"}`, { x: margin, y, size: 9, font: regular, color: INK });

  // Footer
  page.drawText("Debenox Coffee", { x: margin, y: 40, size: 8, font: bold, color: MUTED });
  page.drawText("Thank you for your business.", { x: margin, y: 26, size: 8, font: regular, color: MUTED });

  return doc.save();
}
