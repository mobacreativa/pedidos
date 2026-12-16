import "server-only";
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { APP_NAME, COMPANY_FOOTER, formatDate } from "@/lib/config";
import { LOGO_PATHS, LOGO_SIZE } from "@/lib/logo-paths";
import { formatMoney } from "@/lib/money";
import type { Order } from "@/lib/orders";

// Las fuentes estándar de PDF usan WinAnsi: se sustituyen los caracteres que no admite.
const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
function clean(text: string) {
  return [...text.normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ")]
    .map((ch) => {
      const code = ch.codePointAt(0)!;
      if (ch === "\n" || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.includes(ch)) return ch;
      return "?";
    })
    .join("");
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  for (const paragraph of clean(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) line = candidate;
      else {
        if (line) lines.push(line);
        // Palabras muy largas: se cortan por caracteres
        let rest = word;
        while (font.widthOfTextAtSize(rest, size) > width) {
          let cut = rest.length;
          while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > width) cut--;
          lines.push(rest.slice(0, cut));
          rest = rest.slice(cut);
        }
        line = rest;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function orderPdf(order: Order) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Pedido ${order.order_number}`);
  doc.setProducer(APP_NAME);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.13, 0.13, 0.12);
  const muted = rgb(0.45, 0.45, 0.42);
  const line = rgb(0.86, 0.85, 0.82);

  const W = 595.28, H = 841.89, M = 48;
  const BOTTOM = 84; // espacio reservado para el pie
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;

  const text = (s: string, x: number, size = 10, font = regular, color = ink) =>
    page.drawText(clean(s), { x, y, size, font, color });
  const ensure = (needed: number) => {
    if (y - needed < BOTTOM) {
      page = doc.addPage([W, H]);
      y = H - M;
      tableHeader();
    }
  };

  // Cabecera: logo a la izquierda, número y fecha del pedido a la derecha
  const logo = 78;
  const logoTop = H - 30;
  for (const d of LOGO_PATHS) page.drawSvgPath(d, { x: M - 6, y: logoTop, scale: logo / LOGO_SIZE, color: ink });
  y = H - M - 8;
  const title = `Pedido ${order.order_number}`;
  page.drawText(clean(title), { x: W - M - bold.widthOfTextAtSize(clean(title), 14), y, size: 14, font: bold, color: ink });
  y -= 18;
  const date = formatDate(order.created_at);
  page.drawText(date, { x: W - M - regular.widthOfTextAtSize(date, 10), y, size: 10, font: regular, color: muted });
  if (order.cancelled_at) {
    y -= 18;
    const label = `ANULADO el ${formatDate(order.cancelled_at)}`;
    page.drawText(clean(label), { x: W - M - bold.widthOfTextAtSize(clean(label), 11), y, size: 11, font: bold, color: rgb(0.75, 0.1, 0.1) });
  }
  y = logoTop - logo - 18;

  // Cliente
  text("CLIENTE", M, 8, bold, muted);
  y -= 15;
  const clientLines = [
    order.customer_company,
    order.customer_name,
    order.customer_tax_id ? `CIF/NIF: ${order.customer_tax_id}` : null,
    order.customer_email,
  ].filter(Boolean) as string[];
  const shipLines = [
    ...(order.customer_address ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
    order.customer_phone ? `Tel.: ${order.customer_phone}` : "",
  ].filter(Boolean);
  // Dos columnas: cliente a la izquierda y envío a la derecha
  const colW = (W - 2 * M - 20) / 2, shipX = M + colW + 20;
  const top = y;
  page.drawText(clean("ENVÍO"), { x: shipX, y: y + 15, size: 8, font: bold, color: muted });
  for (const [i, value] of clientLines.entries()) {
    for (const l of wrap(value, i === 0 ? bold : regular, 10, colW)) {
      text(l, M, 10, i === 0 ? bold : regular);
      y -= 14;
    }
  }
  const leftEnd = y;
  y = top;
  for (const value of shipLines) {
    for (const l of wrap(value, regular, 10, colW)) {
      text(l, shipX, 10, regular);
      y -= 14;
    }
  }
  y = Math.min(y, leftEnd) - 16;

  // Tabla de productos
  // Columnas: con precios se añaden «Precio» e «Importe» a la derecha
  const priced = order.items.some((i) => i.unit_price !== null);
  const right = (str: string, xRight: number, size: number, font = regular, color = ink) =>
    page.drawText(clean(str), { x: xRight - font.widthOfTextAtSize(clean(str), size), y, size, font, color });
  const colRef = M, colName = M + 70;
  const colAmount = W - M - 6;                  // borde derecho de «Importe»
  const colPrice = priced ? colAmount - 75 : 0; // borde derecho de «Precio»
  const colQty = priced ? colPrice - 70 : W - M - 6;
  const nameWidth = colQty - 60 - colName;
  function tableHeader() {
    page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: rgb(0.96, 0.95, 0.92) });
    text("REF.", colRef + 6, 8, bold, muted);
    text("PRODUCTO", colName, 8, bold, muted);
    right("CANTIDAD", colQty, 8, bold, muted);
    if (priced) {
      right("PRECIO", colPrice, 8, bold, muted);
      right("IMPORTE", colAmount, 8, bold, muted);
    }
    y -= 24;
  }
  tableHeader();

  for (const item of order.items) {
    const nameLines = wrap(item.product_name, regular, 10, nameWidth);
    const refLines = wrap(item.product_reference || "-", regular, 9, colName - colRef - 14);
    const rows = Math.max(nameLines.length, refLines.length);
    ensure(rows * 13 + 10);
    const top = y;
    refLines.forEach((l, i) => { y = top - i * 13; text(l, colRef + 6, 9, regular, muted); });
    nameLines.forEach((l, i) => { y = top - i * 13; text(l, colName, 10); });
    y = top;
    right(String(item.quantity), colQty, 11, bold);
    if (priced && item.unit_price !== null) {
      right(formatMoney(item.unit_price), colPrice, 10);
      right(formatMoney(item.unit_price * item.quantity), colAmount, 10);
    }
    y = top - rows * 13 - 4;
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.5, color: line });
    y -= 8;
  }

  ensure(90);
  y -= 4;
  right(`Total unidades: ${order.total_units}`, W - M - 6, priced ? 10 : 12, priced ? regular : bold, priced ? muted : ink);
  y -= 18;
  if (order.total !== null) {
    const rows: [string, string, boolean][] = [
      ...(order.shipping_cost !== null
        ? ([
            ["Productos", formatMoney(Math.round(((order.subtotal ?? 0) - order.shipping_cost) * 100) / 100), false],
            ["Gastos de envío", order.shipping_cost ? formatMoney(order.shipping_cost) : "Gratis", false],
          ] as [string, string, boolean][])
        : []),
      ["Base imponible", formatMoney(order.subtotal ?? 0), false],
      [`IVA (${String(order.vat_rate ?? 0).replace(".", ",")} %)`, formatMoney(order.vat_amount ?? 0), false],
      ["TOTAL", formatMoney(order.total), true],
    ];
    for (const [label, value, strong] of rows) {
      if (strong) {
        page.drawLine({ start: { x: W - M - 200, y: y + 12 }, end: { x: W - M, y: y + 12 }, thickness: 0.8, color: ink });
        y -= 4;
      }
      right(label, W - M - 100, strong ? 12 : 10, strong ? bold : regular, strong ? ink : muted);
      right(value, W - M - 6, strong ? 12 : 10, strong ? bold : regular);
      y -= strong ? 18 : 15;
    }
  }
  y -= 14;

  if (order.notes) {
    ensure(40);
    text("OBSERVACIONES", M, 8, bold, muted);
    y -= 15;
    for (const l of wrap(order.notes, regular, 10, W - 2 * M)) {
      ensure(14);
      text(l, M, 10);
      y -= 14;
    }
  }

  // Pie: datos de la empresa y numeración
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: 58 }, end: { x: W - M, y: 58 }, thickness: 0.5, color: line });
    COMPANY_FOOTER.forEach((l, n) => {
      const s = clean(l);
      p.drawText(s, { x: M, y: 44 - n * 11, size: 8, font: n === 0 ? bold : regular, color: muted });
    });
    const num = clean(`Pedido ${order.order_number} · Página ${i + 1} de ${pages.length}`);
    p.drawText(num, { x: W - M - regular.widthOfTextAtSize(num, 8), y: 44, size: 8, font: regular, color: muted });
  });

  return Buffer.from(await doc.save());
}
