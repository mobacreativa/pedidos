import "server-only";
import { getPool } from "@/db/postgres";
import { APP_NAME, formatDate } from "@/lib/config";
import { escapeHtml, mailConfigured, sendMail } from "@/lib/mail";
import type { Order } from "@/lib/orders";
import { orderPdf } from "@/lib/pdf";

function body(order: Order, intro: string) {
  const rows = order.items
    .map((i) => `<tr><td style="padding:6px 10px;color:#777">${escapeHtml(i.product_reference || "-")}</td><td style="padding:6px 10px">${escapeHtml(i.product_name)}</td><td style="padding:6px 10px;text-align:right"><b>${i.quantity}</b></td></tr>`)
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;color:#222;max-width:600px">
<h2 style="margin:0 0 6px">${escapeHtml(APP_NAME)} · Pedido ${escapeHtml(order.order_number)}</h2>
<p style="color:#666;margin:0 0 18px">${escapeHtml(formatDate(order.created_at))}</p>
<p>${escapeHtml(intro)}</p>
<p><b>${escapeHtml(order.customer_company || order.customer_name)}</b><br>${escapeHtml(order.customer_name)} · ${escapeHtml(order.customer_email)}</p>
<table style="border-collapse:collapse;width:100%;font-size:14px;border-top:1px solid #ddd">${rows}</table>
<p style="text-align:right"><b>Total unidades: ${order.total_units}</b></p>
${order.notes ? `<p><b>Observaciones:</b><br>${escapeHtml(order.notes).replace(/\n/g, "<br>")}</p>` : ""}
<p style="color:#666;font-size:13px">Se adjunta el pedido en PDF.</p></div>`;
  const text = [
    `${APP_NAME} · Pedido ${order.order_number} (${formatDate(order.created_at)})`,
    intro,
    "",
    ...order.items.map((i) => `${i.quantity} x ${i.product_name}${i.product_reference ? ` [${i.product_reference}]` : ""}`),
    "",
    `Total unidades: ${order.total_units}`,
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
