"use server";

import { redirect } from "next/navigation";
import { getPool } from "@/db/postgres";
import { createSession, destroySession, getCurrentUser, homeFor, recordLogin, requireUser, type User } from "@/lib/auth";
import { VAT_RATE } from "@/lib/config";
import { computeTotals, formatMoney, MIN_ORDER_AMOUNT } from "@/lib/money";
import { getOrder } from "@/lib/orders";
import { sendOrderToErp } from "@/lib/erp";
import { sendOrderEmails } from "@/lib/notify";
import { MIN_PASSWORD_LENGTH, hashPassword, verifyPassword } from "@/lib/password";
import { mailConfigured } from "@/lib/mail";
import { validPhone } from "@/lib/phone";
import { normalizeTaxId, validTaxId } from "@/lib/tax-id";
import { consumeReset, findResetUser, sendResetLink } from "@/lib/reset";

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
    "SELECT id::int AS id, role, password_hash, active, must_change_password FROM users WHERE email = $1 OR username = $1 LIMIT 1",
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
  await recordLogin(user.id);
  redirect(homeFor(user));
}

// ───────────── Recuperar contraseña ─────────────

const resetRequests = new Map<string, { count: number; until: number }>();
const RESET_SENT =
  "Si los datos corresponden a una cuenta, te hemos enviado un correo con un enlace para elegir una nueva contraseña. Revisa también la carpeta de spam.";

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const login = String(form.get("login") ?? "").trim().toLowerCase();
  if (!login) return { error: "Escribe tu usuario o tu correo electrónico." };
  if (!mailConfigured())
    return { error: "Ahora mismo no podemos enviar correos. Ponte en contacto con nosotros para que te cambiemos la contraseña." };

  // Como mucho 3 solicitudes cada 15 minutos por usuario/correo
  const now = Date.now();
  const entry = resetRequests.get(login);
  const count = entry && entry.until > now ? entry.count : 0;
  if (count >= 3) return { ok: RESET_SENT };
  resetRequests.set(login, { count: count + 1, until: entry && entry.until > now ? entry.until : now + 15 * 60_000 });

  const { rows } = await getPool().query<{ id: number; email: string; name: string }>(
    "SELECT id::int AS id, email, name FROM users WHERE (email = $1 OR username = $1) AND active LIMIT 1",
    [login]
  );
  if (rows[0]) {
    try {
      await sendResetLink(rows[0]);
    } catch (error) {
      console.error("Error enviando el correo para recuperar la contraseña", error);
    }
  }
  // Mismo mensaje exista o no la cuenta, para no revelar qué usuarios hay
  return { ok: RESET_SENT };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  if (password !== String(form.get("password2") ?? "")) return { error: "Las contraseñas no coinciden." };
  const user = await findResetUser(token);
  if (!user || !(await consumeReset(token)))
    return { error: "El enlace ya no es válido o ha caducado. Vuelve a pedir uno nuevo." };

  const pool = getPool();
  await pool.query("UPDATE users SET password_hash = $2, must_change_password = false, updated_at = NOW() WHERE id = $1", [
    user.id,
    await hashPassword(password),
  ]);
  // Se cierran todas las sesiones abiertas y se invalidan otros enlaces pendientes
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
  await pool.query("DELETE FROM password_resets WHERE user_id = $1 AND used_at IS NULL", [user.id]);
  attempts.delete(user.email);
  if (user.username) attempts.delete(user.username);

  const { rows } = await pool.query<User>("SELECT id::int AS id, role, must_change_password FROM users WHERE id = $1", [user.id]);
  await createSession(user.id);
  await recordLogin(user.id);
  redirect(homeFor(rows[0]));
}

/** Cambio obligatorio de la contraseña provisional en el primer acceso. */
export async function changeOwnPassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  const password = String(form.get("password") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  if (password !== String(form.get("password2") ?? "")) return { error: "Las contraseñas no coinciden." };
  const pool = getPool();
  const { rows } = await pool.query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (rows[0] && (await verifyPassword(password, rows[0].password_hash)))
    return { error: "La nueva contraseña tiene que ser distinta de la provisional." };
  await pool.query("UPDATE users SET password_hash = $2, must_change_password = false, updated_at = NOW() WHERE id = $1", [
    user.id,
    await hashPassword(password),
  ]);
  // Se cierran las demás sesiones y se abre una nueva
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
  await createSession(user.id);
  redirect(homeFor({ role: user.role, must_change_password: false }));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export type ConfirmResult =
  | { ok: true; orderId: number; orderNumber: string; email: "sent" | "failed" | "skipped" }
  | { ok: false; error: string };

export async function confirmOrder(input: {
  items: { productId: number; quantity: number }[];
  notes?: string;
  customer?: { name?: string; company?: string; taxId?: string };
  shipping?: { address?: string; phone?: string };
}): Promise<ConfirmResult> {
  const user = await requireUser();
  const merged = new Map<number, number>();
  for (const item of input.items ?? []) {
    if (!Number.isInteger(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100000)
      return { ok: false, error: "Hay cantidades no válidas en el pedido." };
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  }
  if (!merged.size) return { ok: false, error: "El pedido está vacío." };
  const notes = String(input.notes ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 2000) || null;
  const shippingAddress = String(input.shipping?.address ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 500);
  const shippingPhone = String(input.shipping?.phone ?? "").trim().slice(0, 30);
  const customerName = String(input.customer?.name ?? "").trim().slice(0, 120);
  const customerCompany = String(input.customer?.company ?? "").trim().slice(0, 160) || null;
  const customerTaxId = normalizeTaxId(String(input.customer?.taxId ?? "")).slice(0, 40);
  if (!customerName) return { ok: false, error: "Indica tu nombre y apellidos." };
  if (!validTaxId(customerTaxId)) return { ok: false, error: "Indica un CIF/NIF válido." };
  if (!shippingAddress) return { ok: false, error: "Indica la dirección de envío." };
  if (!validPhone(shippingPhone)) return { ok: false, error: "Indica un teléfono de contacto válido." };

  const pool = getPool();
  const client = await pool.connect();
  let orderId: number;
  try {
    await client.query("BEGIN");
    const products = await client.query<{ id: number; name: string; reference: string | null; price: number | null; min_quantity: number }>(
      `SELECT id::int AS id, name, reference, price::float8 AS price, min_quantity FROM products
        WHERE active AND id = ANY($1::bigint[])
          AND ($2 OR category_id IN (SELECT category_id FROM user_categories WHERE user_id = $3))`,
      [[...merged.keys()], user.role === "admin", user.id]
    );
    if (products.rows.length !== merged.size) {
      await client.query("ROLLBACK");
      return { ok: false, error: "Algún producto ya no está disponible. Revisa tu pedido." };
    }
    const byId = new Map(products.rows.map((p) => [p.id, p]));
    const belowMin = [...merged.keys()].map((id) => byId.get(id)!).filter((p) => merged.get(p.id)! < p.min_quantity);
    if (belowMin.length) {
      await client.query("ROLLBACK");
      return { ok: false, error: `Pedido mínimo no alcanzado: ${belowMin.map((p) => `${p.name} (mín. ${p.min_quantity} uds.)`).join(", ")}.` };
    }
    const totalUnits = [...merged.values()].reduce((a, b) => a + b, 0);
    // Los precios salen siempre de la base de datos, nunca del navegador
    const totals = computeTotals([...merged].map(([id, quantity]) => ({ quantity, price: byId.get(id)!.price })), VAT_RATE);
    if ((totals?.products ?? 0) < MIN_ORDER_AMOUNT) {
      await client.query("ROLLBACK");
      return { ok: false, error: `El pedido mínimo es de ${formatMoney(MIN_ORDER_AMOUNT)} (sin IVA). Ahora llevas ${formatMoney(totals?.products ?? 0)}.` };
    }
    const order = await client.query<{ id: number }>(
      `INSERT INTO orders (user_id, customer_name, customer_company, customer_email, customer_phone, customer_address, notes, total_units,
                           subtotal, vat_rate, vat_amount, total, shipping_cost, customer_tax_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id::int AS id`,
      [user.id, customerName, customerCompany, user.email, shippingPhone, shippingAddress, notes, totalUnits,
       totals?.subtotal ?? null, totals?.vatRate ?? null, totals?.vatAmount ?? null, totals?.total ?? null, totals?.shipping ?? null, customerTaxId]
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
  // El correo y el envío al ERP van en paralelo; ninguno de los dos lanza errores.
  const [email] = await Promise.all([sendOrderEmails(order), sendOrderToErp(order)]);
  return { ok: true, orderId, orderNumber: order.order_number, email };
}
