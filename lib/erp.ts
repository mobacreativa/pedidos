import "server-only";
import { createHmac } from "node:crypto";
import { getPool } from "@/db/postgres";
import type { Order } from "@/lib/orders";

/** Tiempo máximo de espera a que el ERP responda. */
const TIMEOUT_MS = 15_000;

export const erpConfigured = () => Boolean(process.env.ERP_WEBHOOK_URL && process.env.ERP_WEBHOOK_SECRET);

/** Datos que recibe el ERP. Los precios van para referencia; el ERP no los muestra en producción. */
function payload(order: Order) {
  return {
    event: "order.created",
    order: {
      id: order.id,
      order_number: order.order_number,
      created_at: new Date(order.created_at).toISOString(),
      customer: {
        name: order.customer_name,
        company: order.customer_company,
        email: order.customer_email,
        phone: order.customer_phone,
        tax_id: order.customer_tax_id,
        address: order.customer_address,
      },
      notes: order.notes,
      total_units: order.total_units,
      items: order.items.map((i) => ({ name: i.product_name, reference: i.product_reference, quantity: i.quantity, unit_price: i.unit_price })),
      subtotal: order.subtotal,
      shipping_cost: order.shipping_cost,
      vat_rate: order.vat_rate,
      vat_amount: order.vat_amount,
      total: order.total,
    },
  };
}

/** Firma HMAC-SHA256 (base64) de «marca_de_tiempo.cuerpo», la que comprueba el ERP. */
export function signErpBody(body: string, timestamp: string, secret: string) {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("base64");
}

/** Envía el pedido al ERP y guarda el resultado. Nunca lanza. */
export async function sendOrderToErp(order: Order) {
  const pool = getPool();
  const url = process.env.ERP_WEBHOOK_URL;
  const secret = process.env.ERP_WEBHOOK_SECRET;
  if (!url || !secret) {
    await pool.query("UPDATE orders SET erp_status = 'skipped', erp_error = $2 WHERE id = $1", [order.id, "ERP no configurado"]);
    return "skipped" as const;
  }
  try {
    const body = JSON.stringify(payload(order));
    const timestamp = String(Math.floor(Date.now() / 1000));
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Moba-Timestamp": timestamp,
        "X-Moba-Signature": signErpBody(body, timestamp, secret),
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: string; order_id?: string } | null;
    if (!res.ok || !data?.ok) throw new Error(`El ERP respondió ${res.status}${data?.result ? `: ${data.result}` : ""}`);
    await pool.query(
      "UPDATE orders SET erp_status = 'sent', erp_error = NULL, erp_order_id = $2, erp_sent_at = NOW() WHERE id = $1",
      [order.id, data.order_id ?? null]
    );
    return "sent" as const;
  } catch (error) {
    console.error("Error enviando el pedido al ERP", error);
    const name = error instanceof Error ? error.name : "";
    const message =
      name === "TimeoutError" ? "El ERP no respondió a tiempo"
      : name === "TypeError" ? "No se pudo conectar con el ERP"
      : String(error instanceof Error ? error.message : error);
    await pool.query("UPDATE orders SET erp_status = 'failed', erp_error = $2 WHERE id = $1", [order.id, message.slice(0, 500)]);
    return "failed" as const;
  }
}
