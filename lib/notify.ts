import "server-only";
import { getPool } from "@/db/postgres";
import { APP_NAME, formatDate } from "@/lib/config";
import { escapeHtml, mailConfigured, sendMail } from "@/lib/mail";
import { formatMoney } from "@/lib/money";
import type { Order } from "@/lib/orders";
import { orderPdf } from "@/lib/pdf";

function body(order: Order, intro: string) {
  const td = 'style="padding:6px 10px;border-bottom:1px solid #eee"';
  const tdr = 'style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap"';
  const priced = order.items.some((i) => i.unit_price !== null);
  const rows = order.items
    .map((i) => `<tr><td ${td}><span style="color:#777">${escapeHtml(i.product_reference || "-")}</span></td><td ${td}>${escapeHtml(i.product_name)}</td><td ${tdr}><b>${i.quantity}</b></td>${
      priced ? `<td ${tdr}>${i.unit_price !== null ? formatMoney(i.unit_price) : ""}</td><td ${tdr}>${i.unit_price !== null ? formatMoney(i.unit_price * i.quantity) : ""}</td>` : ""
    }</tr>`)
    .join("");
  const totals = order.total !== null
    ? `<table style="margin-left:auto;font-size:14px;border-collapse:collapse">
${order.shipping_cost !== null ? `<tr><td style="padding:3px 10px;color:#666">Gastos de envío</td><td style="padding:3px 10px;text-align:right">${order.shipping_cost ? formatMoney(order.shipping_cost) : "Gratis"}</td></tr>` : ""}
<tr><td style="padding:3px 10px;color:#666">Base imponible</td><td style="padding:3px 10px;text-align:right">${formatMoney(order.subtotal ?? 0)}</td></tr>
<tr><td style="padding:3px 10px;color:#666">IVA (${order.vat_rate} %)</td><td style="padding:3px 10px;text-align:right">${formatMoney(order.vat_amount ?? 0)}</td></tr>
<tr><td style="padding:6px 10px;border-top:2px solid #222"><b>Total</b></td><td style="padding:6px 10px;border-top:2px solid #222;text-align:right"><b>${formatMoney(order.total)}</b></td></tr></table>`
    : "";
  const html = `<div style="font-family:Arial,sans-serif;color:#222;max-width:600px">
<h2 style="margin:0 0 6px">${escapeHtml(APP_NAME)} · Pedido ${escapeHtml(order.order_number)}</h2>
<p style="color:#666;margin:0 0 18px">${escapeHtml(formatDate(order.created_at))}</p>
<p>${escapeHtml(intro)}</p>
<p><b>${escapeHtml(order.customer_company || order.customer_name)}</b><br>${escapeHtml(order.customer_name)} · ${escapeHtml(order.customer_email)}${order.customer_tax_id ? `<br>CIF/NIF: ${escapeHtml(order.customer_tax_id)}` : ""}</p>
${order.customer_address || order.customer_phone ? `<p><b>Envío:</b><br>${escapeHtml(order.customer_address ?? "").replace(/\n/g, "<br>")}${order.customer_phone ? `<br>Tel.: ${escapeHtml(order.customer_phone)}` : ""}</p>` : ""}
<table style="border-collapse:collapse;width:100%;font-size:14px;border-top:1px solid #ddd">${rows}</table>
<p style="text-align:right;color:#666">Total unidades: ${order.total_units}</p>
${totals}
${order.notes ? `<p><b>Observaciones:</b><br>${escapeHtml(order.notes).replace(/\n/g, "<br>")}</p>` : ""}
<p style="color:#666;font-size:13px">Se adjunta el pedido en PDF.</p></div>`;
  const text = [
    `${APP_NAME} · Pedido ${order.order_number} (${formatDate(order.created_at)})`,
    intro,
    "",
    `Cliente: ${order.customer_company ? `${order.customer_company} · ` : ""}${order.customer_name}${order.customer_tax_id ? ` · CIF/NIF: ${order.customer_tax_id}` : ""}`,
    ...(order.customer_address ? [`Envío: ${order.customer_address.replace(/\n/g, ", ")}`] : []),
    ...(order.customer_phone ? [`Tel.: ${order.customer_phone}`] : []),
    "",
    ...order.items.map((i) => `${i.quantity} x ${i.product_name}${i.product_reference ? ` [${i.product_reference}]` : ""}${
      i.unit_price !== null ? ` · ${formatMoney(i.unit_price)} = ${formatMoney(i.unit_price * i.quantity)}` : ""
    }`),
    "",
    `Total unidades: ${order.total_units}`,
    ...(order.total !== null
      ? [...(order.shipping_cost !== null ? [`Gastos de envío: ${order.shipping_cost ? formatMoney(order.shipping_cost) : "Gratis"}`] : []), `Base imponible: ${formatMoney(order.subtotal ?? 0)}`, `IVA (${order.vat_rate} %): ${formatMoney(order.vat_amount ?? 0)}`, `TOTAL: ${formatMoney(order.total)}`]
      : []),
    order.notes ? `\nObservaciones:\n${order.notes}` : "",
  ].join("\n");
  return { html, text };
}

/** Envía el PDF del pedido al cliente y al administrador y guarda el resultado. Nunca lanza. */
export async function sendOrderEmails(order: Order) {
  const pool = getPool();
  if (!mailConfigured()) {
    await pool.query("UPDATE orders SET email_status = 'skipped', email_error = $2 WHERE id = $1", [
      order.id,
      "Correo no configurado",
    ]);
    return "skipped" as const;
  }
  try {
    const pdf = await orderPdf(order);
    const attachments = [{ filename: `pedido-${order.order_number}.pdf`, content: pdf }];
    const adminTo = (process.env.ORDER_NOTIFY_EMAIL || process.env.ADMIN_EMAIL || "")
      .split(",").map((s) => s.trim()).filter(Boolean);

    const client = body(order, "Gracias por tu pedido. Lo hemos recibido correctamente.");
    await sendMail({ to: [order.customer_email], subject: `Pedido ${order.order_number} confirmado`, ...client, attachments });
    if (adminTo.length) {
      const admin = body(order, `Nuevo pedido de ${order.customer_company || order.customer_name}.`);
      await sendMail({
        to: adminTo,
        subject: `Nuevo pedido ${order.order_number} · ${order.customer_company || order.customer_name}`,
        ...admin,
        attachments,
      });
    }
    await pool.query("UPDATE orders SET email_status = 'sent', email_error = NULL WHERE id = $1", [order.id]);
    return "sent" as const;
  } catch (error) {
    console.error("Error enviando el pedido por correo", error);
    await pool.query("UPDATE orders SET email_status = 'failed', email_error = $2 WHERE id = $1", [
      order.id,
      String(error instanceof Error ? error.message : error).slice(0, 500),
    ]);
    return "failed" as const;
  }
}
