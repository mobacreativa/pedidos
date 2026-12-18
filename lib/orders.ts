import "server-only";
import { getPool } from "@/db/postgres";

export type OrderItem = { product_name: string; product_reference: string | null; quantity: number; unit_price: number | null };
export type Order = {
  id: number;
  order_number: string;
  user_id: number | null;
  customer_name: string;
  customer_company: string | null;
  customer_email: string;
  customer_phone: string | null;
  customer_tax_id: string | null;
  customer_address: string | null;
  notes: string | null;
  total_units: number;
  subtotal: number | null;
  shipping_cost: number | null;
  vat_rate: number | null;
  vat_amount: number | null;
  total: number | null;
  email_status: "pending" | "sent" | "failed" | "skipped";
  email_error: string | null;
  erp_status: "pending" | "sent" | "failed" | "skipped";
  erp_error: string | null;
  erp_order_id: string | null;
  erp_sent_at: Date | null;
  created_at: Date;
  cancelled_at: Date | null;
  items: OrderItem[];
};

export async function getOrder(id: number): Promise<Order | null> {
  const pool = getPool();
  const { rows } = await pool.query<Omit<Order, "items">>(
    `SELECT id::int AS id, order_number, user_id::int AS user_id, customer_name, customer_company, customer_email,
            customer_phone, customer_tax_id, customer_address, notes, total_units,
            subtotal::float8 AS subtotal, shipping_cost::float8 AS shipping_cost, vat_rate::float8 AS vat_rate, vat_amount::float8 AS vat_amount, total::float8 AS total, email_status, email_error,
            erp_status, erp_error, erp_order_id, erp_sent_at, created_at, cancelled_at
       FROM orders WHERE id = $1`,
    [id]
  );
  if (!rows[0]) return null;
  const items = await pool.query<OrderItem>(
    "SELECT product_name, product_reference, quantity, unit_price::float8 AS unit_price FROM order_items WHERE order_id = $1 ORDER BY id",
    [id]
  );
  return { ...rows[0], items: items.rows };
}
