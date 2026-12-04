"use server";

import { redirect } from "next/navigation";
import { getPool } from "@/db/postgres";
import { createSession, destroySession, homeFor, requireUser, type User } from "@/lib/auth";
import { VAT_RATE } from "@/lib/config";
import { computeTotals } from "@/lib/money";
import { getOrder } from "@/lib/orders";
import { sendOrderEmails } from "@/lib/notify";
import { verifyPassword } from "@/lib/password";

export type FormState = { error?: string; ok?: string } | undefined;

// Freno sencillo contra intentos repetidos de inicio de sesión (por correo, en memoria).
const attempts = new Map<string, { count: number; until: number }>();

export async function login(_: FormState, form: FormData): Promise<FormState> {
  // Se puede entrar con el usuario de acceso o con el correo
  const email = String(form.get("login") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Introduce tu usuario y tu contraseña." };

  const entry = attempts.get(email);
  if (entry && entry.count >= 5 && entry.until > Date.now())
    return { error: "Demasiados intentos. Espera unos minutos y vuelve a probar." };

  const { rows } = await getPool().query<User & { password_hash: string }>(
    "SELECT id::int AS id, role, password_hash, active FROM users WHERE email = $1 OR username = $1 LIMIT 1",
    [email]
  );
  const user = rows[0];
  const valid = user ? await verifyPassword(password, user.password_hash) : false;
  if (!user || !valid || !user.active) {
    const count = (entry && entry.until > Date.now() ? entry.count : 0) + 1;
    attempts.set(email, { count, until: Date.now() + 10 * 60_000 });
    return { error: user && valid && !user.active ? "Tu cuenta está desactivada." : "Usuario o contraseña incorrectos." };
  }
  attempts.delete(email);
  await createSession(user.id);
  redirect(homeFor(user));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export type ConfirmResult =
  | { ok: true; orderId: number; orderNumber: string; email: "sent" | "failed" | "skipped" }
  | { ok: false; error: string };

export async function confirmOrder(input: { items: { productId: number; quantity: number }[]; notes?: string }): Promise<ConfirmResult> {
  const user = await requireUser();
  const merged = new Map<number, number>();
  for (const item of input.items ?? []) {
    if (!Number.isInteger(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100000)
      return { ok: false, error: "Hay cantidades no válidas en el pedido." };
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  }
  if (!merged.size) return { ok: false, error: "El pedido está vacío." };
  const notes = String(input.notes ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 2000) || null;

  const pool = getPool();
  const client = await pool.connect();
  let orderId: number;
  try {
    await client.query("BEGIN");
    const products = await client.query<{ id: number; name: string; reference: string | null; price: number | null }>(
      "SELECT id::int AS id, name, reference, price::float8 AS price FROM products WHERE active AND id = ANY($1::bigint[])",
      [[...merged.keys()]]
    );
    if (products.rows.length !== merged.size) {
      await client.query("ROLLBACK");
      return { ok: false, error: "Algún producto ya no está disponible. Revisa tu pedido." };
    }
    const totalUnits = [...merged.values()].reduce((a, b) => a + b, 0);
    const byId = new Map(products.rows.map((p) => [p.id, p]));
    // Los precios salen siempre de la base de datos, nunca del navegador
    const totals = computeTotals([...merged].map(([id, quantity]) => ({ quantity, price: byId.get(id)!.price })), VAT_RATE);
    const order = await client.query<{ id: number }>(
      `INSERT INTO orders (user_id, customer_name, customer_company, customer_email, customer_phone, customer_address, notes, total_units,
                           subtotal, vat_rate, vat_amount, total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id::int AS id`,
      [user.id, user.name, user.company, user.email, user.phone, user.address, notes, totalUnits,
       totals?.subtotal ?? null, totals?.vatRate ?? null, totals?.vatAmount ?? null, totals?.total ?? null]
    );
    orderId = order.rows[0].id;
    const year = new Date().getFullYear();
    await client.query("UPDATE orders SET order_number = $2 WHERE id = $1", [orderId, `${year}-${String(orderId).padStart(5, "0")}`]);
    for (const [productId, quantity] of merged) {
      const p = byId.get(productId)!;
      await client.query(
        "INSERT INTO order_items (order_id, product_id, product_name, product_reference, quantity, unit_price) VALUES ($1,$2,$3,$4,$5,$6)",
        [orderId, productId, p.name, p.reference, quantity, p.price]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creando el pedido", error);
    return { ok: false, error: "No se pudo guardar el pedido. Inténtalo de nuevo." };
  } finally {
    client.release();
  }

  const order = (await getOrder(orderId))!;
  const email = await sendOrderEmails(order);
  return { ok: true, orderId, orderNumber: order.order_number, email };
}
