"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/db/postgres";
import { requireAdmin } from "@/lib/auth";
import { isEmail, optionalText, requiredText } from "@/lib/config";
import { erpConfigured, sendOrderToErp } from "@/lib/erp";
import { sendOrderEmails } from "@/lib/notify";
import { parsePrice } from "@/lib/money";
import { getOrder } from "@/lib/orders";
import { MIN_PASSWORD_LENGTH, hashPassword } from "@/lib/password";
import type { FormState } from "../actions";

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "23505";
const duplicateMessage = (e: unknown) =>
  (e as { constraint?: string })?.constraint === "users_username_idx"
    ? "Ese usuario de acceso ya lo tiene otro cliente. Elige otro."
    : "Ya existe otro usuario con ese correo.";
const USERNAME_ERROR =
  "El usuario de acceso debe ser un correo electrónico o tener entre 3 y 60 caracteres: letras sin tildes, números, punto, guion o guion bajo, sin espacios.";

const USERNAME_RE = /^[a-z0-9._-]{3,60}$/;

/** Usuario de acceso válido: un nombre sencillo o un correo electrónico. */
const validUsername = (username: string) => USERNAME_RE.test(username) || (username.length <= 254 && isEmail(username));

/**
 * Se entra con el usuario o con el correo, así que un usuario no puede coincidir con el correo
 * o el usuario de otra cuenta.
 */
async function usernameClash(username: string, email: string, id: number | null) {
  const { rows } = await getPool().query(
    `SELECT 1 FROM users WHERE ($3::bigint IS NULL OR id <> $3) AND (lower(email) = $1 OR username = $2) LIMIT 1`,
    [username, email, id]
  );
  return rows.length > 0;
}
const CLASH_ERROR = "Ese usuario de acceso coincide con el correo o el usuario de otra cuenta. Elige otro.";

const isForeignKeyViolation = (e: unknown) => (e as { code?: string })?.code === "23503";

/** Ids de categoría marcados en el formulario (casillas «categories»). */
function categoryIds(form: FormData) {
  return [...new Set(form.getAll("categories").map(Number).filter((n) => Number.isInteger(n) && n > 0))];
}

async function saveUserCategories(userId: number, ids: number[]) {
  const pool = getPool();
  await pool.query("DELETE FROM user_categories WHERE user_id = $1", [userId]);
  if (ids.length)
    await pool.query(
      "INSERT INTO user_categories (user_id, category_id) SELECT $1, id FROM categories WHERE id = ANY($2::bigint[]) ON CONFLICT DO NOTHING",
      [userId, ids]
    );
}

function userFields(form: FormData) {
  return {
    // Si se deja vacío, el usuario de acceso es el propio correo
    username: (requiredText(form, "username", 254) || requiredText(form, "email", 254)).toLowerCase(),
    email: requiredText(form, "email", 254).toLowerCase(),
    name: requiredText(form, "name", 160),
    company: optionalText(form, "company", 160),
    tax_id: optionalText(form, "tax_id", 40),
    phone: optionalText(form, "phone", 40),
    address: optionalText(form, "address", 1000),
    role: form.get("role") === "admin" ? "admin" : form.get("role") === "viewer" ? "viewer" : "client",
  };
}

// ───────────── Usuarios ─────────────

export async function createUser(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const f = userFields(form);
  const password = String(form.get("password") ?? "");
  if (!f.name) return { error: "El nombre es obligatorio." };
  if (!validUsername(f.username)) return { error: USERNAME_ERROR };
  if (!isEmail(f.email)) return { error: "El correo no es válido." };
  if (await usernameClash(f.username, f.email, null)) return { error: CLASH_ERROR };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  let id: number;
  try {
    const { rows } = await getPool().query<{ id: number }>(
      `INSERT INTO users (username, email, password_hash, role, name, company, tax_id, phone, address, must_change_password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id::int AS id`,
      [f.username, f.email, await hashPassword(password), f.role, f.name, f.company, f.tax_id, f.phone, f.address, form.get("must_change") === "on"]
    );
    id = rows[0].id;
    await saveUserCategories(id, categoryIds(form));
  } catch (e) {
    if (isUniqueViolation(e)) return { error: duplicateMessage(e) };
    throw e;
  }
  revalidatePath("/admin/usuarios");
  redirect(`/admin/usuarios/${id}?creado=1`);
}

export async function updateUser(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = Number(form.get("id"));
  const f = userFields(form);
  const active = form.get("active") === "on";
  if (!f.name) return { error: "El nombre es obligatorio." };
  if (!validUsername(f.username)) return { error: USERNAME_ERROR };
  if (!isEmail(f.email)) return { error: "El correo no es válido." };
  if (await usernameClash(f.username, f.email, id)) return { error: CLASH_ERROR };
  if (id === admin.id && (f.role !== "admin" || !active))
    return { error: "No puedes quitarte el rol de administrador ni desactivar tu propia cuenta." };
  try {
    await getPool().query(
      `UPDATE users SET email=$2, role=$3, name=$4, company=$5, tax_id=$6, phone=$7, address=$8, active=$9, username=$10, updated_at=NOW()
        WHERE id=$1`,
      [id, f.email, f.role, f.name, f.company, f.tax_id, f.phone, f.address, active, f.username]
    );
  } catch (e) {
    if (isUniqueViolation(e)) return { error: duplicateMessage(e) };
    throw e;
  }
  await saveUserCategories(id, categoryIds(form));
  if (!active) await getPool().query("DELETE FROM sessions WHERE user_id = $1", [id]);
  revalidatePath("/admin/usuarios");
  return { ok: "Datos guardados." };
}

export async function setUserPassword(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = Number(form.get("id"));
  const password = String(form.get("password") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  if (password !== String(form.get("password2") ?? "")) return { error: "Las contraseñas no coinciden." };
  // Si se la cambias a otro usuario, por defecto tendrá que cambiarla al entrar
  const mustChange = id !== admin.id && form.get("must_change") === "on";
  await getPool().query("UPDATE users SET password_hash=$2, must_change_password=$3, updated_at=NOW() WHERE id=$1", [
    id,
    await hashPassword(password),
    mustChange,
  ]);
  // Cierra las sesiones abiertas de ese usuario (salvo la tuya si te cambias la tuya)
  if (id !== admin.id) await getPool().query("DELETE FROM sessions WHERE user_id = $1", [id]);
  return { ok: mustChange ? "Contraseña actualizada. Tendrá que cambiarla la próxima vez que entre." : "Contraseña actualizada." };
}

export async function deleteUser(form: FormData) {
  const admin = await requireAdmin();
  const id = Number(form.get("id"));
  if (id === admin.id) return;
  await getPool().query("DELETE FROM users WHERE id = $1", [id]);
  revalidatePath("/admin/usuarios");
  redirect("/admin/usuarios");
}

// ───────────── Productos ─────────────

const MAX_IMAGE = 5 * 1024 * 1024;

async function readImage(form: FormData): Promise<{ data: Buffer; type: string } | { error: string } | null> {
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_IMAGE) return { error: "La foto no puede superar los 5 MB." };
  const data = Buffer.from(await file.arrayBuffer());
  // Se comprueba el contenido real del archivo, no solo la extensión
  const type =
    data[0] === 0xff && data[1] === 0xd8 ? "image/jpeg"
    : data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "image/png"
    : data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP" ? "image/webp"
    : data.subarray(0, 3).toString("ascii") === "GIF" ? "image/gif"
    : null;
  if (!type) return { error: "La foto debe ser JPG, PNG, WebP o GIF." };
  return { data, type };
}

/** Pedido mínimo: entero de 1 a 100000; vacío = 1. NaN si no es válido. */
function parseMin(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  if (!raw) return 1;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : NaN;
}

function productFields(form: FormData) {
  return {
    name: requiredText(form, "name", 200),
    reference: optionalText(form, "reference", 80),
    description: optionalText(form, "description", 2000),
    price: parsePrice(String(form.get("price") ?? "")),
    active: form.get("active") === "on",
    category_id: Number(form.get("category_id")) || null,
    min_quantity: parseMin(form.get("min_quantity")),
  };
}

export async function createProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const f = productFields(form);
  if (!f.name) return { error: "El nombre es obligatorio." };
  if (Number.isNaN(f.price)) return { error: "El precio no es válido. Escríbelo así: 1,80" };
  if (!f.category_id) return { error: "Elige la categoría del producto." };
  if (Number.isNaN(f.min_quantity)) return { error: "El pedido mínimo debe ser un número entero de 1 en adelante." };
  const image = await readImage(form);
  if (image && "error" in image) return { error: image.error };
  try {
    await getPool().query(
      `INSERT INTO products (name, reference, description, price, active, category_id, min_quantity, image, image_type, image_version)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [f.name, f.reference, f.description, f.price, f.active, f.category_id, f.min_quantity, image?.data ?? null, image?.type ?? null, image ? 1 : 0]
    );
  } catch (e) {
    if (isForeignKeyViolation(e)) return { error: "La categoría elegida ya no existe." };
    throw e;
  }
  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  redirect("/admin/productos?creado=1");
}

export async function updateProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(form.get("id"));
  const f = productFields(form);
  if (!f.name) return { error: "El nombre es obligatorio." };
  if (Number.isNaN(f.price)) return { error: "El precio no es válido. Escríbelo así: 1,80" };
  if (!f.category_id) return { error: "Elige la categoría del producto." };
  if (Number.isNaN(f.min_quantity)) return { error: "El pedido mínimo debe ser un número entero de 1 en adelante." };
  const image = await readImage(form);
  if (image && "error" in image) return { error: image.error };
  const pool = getPool();
  try {
    await pool.query(
      "UPDATE products SET name=$2, reference=$3, description=$4, price=$5, active=$6, category_id=$7, min_quantity=$8, updated_at=NOW() WHERE id=$1",
      [id, f.name, f.reference, f.description, f.price, f.active, f.category_id, f.min_quantity]
    );
  } catch (e) {
    if (isForeignKeyViolation(e)) return { error: "La categoría elegida ya no existe." };
    throw e;
  }
  if (image) {
    await pool.query("UPDATE products SET image=$2, image_type=$3, image_version=image_version+1 WHERE id=$1", [id, image.data, image.type]);
  } else if (form.get("remove_image") === "on") {
    await pool.query("UPDATE products SET image=NULL, image_type=NULL, image_version=image_version+1 WHERE id=$1", [id]);
  }
  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  redirect("/admin/productos?guardado=1");
}

export async function deleteProduct(form: FormData) {
  await requireAdmin();
  await getPool().query("DELETE FROM products WHERE id = $1", [Number(form.get("id"))]);
  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  redirect("/admin/productos");
}

// ───────────── Pedidos ─────────────

export async function resendOrderEmail(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const order = await getOrder(Number(form.get("id")));
  if (!order) return { error: "Pedido no encontrado." };
  const result = await sendOrderEmails(order);
  revalidatePath(`/admin/pedidos/${order.id}`);
  if (result === "sent") return { ok: "Correo reenviado al cliente y al administrador." };
  if (result === "skipped") return { error: "El envío de correo no está configurado en el servidor." };
  return { error: "No se pudo enviar el correo. Revisa la configuración." };
}

/** Vuelve a enviar el pedido al ERP. El ERP no lo duplica si ya lo tenía. */
export async function resendOrderToErp(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const order = await getOrder(Number(form.get("id")));
  if (!order) return { error: "Pedido no encontrado." };
  if (order.cancelled_at) return { error: "El pedido está anulado." };
  if (!erpConfigured()) return { error: "La conexión con el ERP no está configurada en el servidor." };
  const result = await sendOrderToErp(order);
  revalidatePath(`/admin/pedidos/${order.id}`);
  revalidatePath("/admin/pedidos");
  if (result === "sent") return { ok: "Pedido enviado al ERP." };
  return { error: "No se pudo enviar al ERP. Revisa el motivo indicado arriba." };
}

/** Anula un pedido: se conserva, marcado como anulado. Se puede reactivar. */
export async function cancelOrder(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  await getPool().query("UPDATE orders SET cancelled_at = NOW() WHERE id = $1 AND cancelled_at IS NULL", [id]);
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${id}`);
  revalidatePath("/mis-pedidos");
}

export async function reactivateOrder(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  await getPool().query("UPDATE orders SET cancelled_at = NULL WHERE id = $1", [id]);
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${id}`);
  revalidatePath("/mis-pedidos");
}

/** Elimina el pedido y sus líneas para siempre. */
export async function deleteOrder(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  await getPool().query("DELETE FROM orders WHERE id = $1", [id]);
  revalidatePath("/admin/pedidos");
  revalidatePath("/mis-pedidos");
  redirect("/admin/pedidos?eliminado=1");
}

// ───────────── Importación masiva de fotos ─────────────

export type ImportResult = { status: "created" | "updated" | "error"; message?: string };

/** Crea un producto a partir de una foto o, si ya existe uno con el mismo nombre, actualiza su foto y su precio. */
export async function importProduct(form: FormData): Promise<ImportResult> {
  await requireAdmin();
  const name = requiredText(form, "name", 200);
  const reference = optionalText(form, "reference", 80);
  const description = optionalText(form, "description", 2000);
  const price = parsePrice(String(form.get("price") ?? ""));
  const categoryId = Number(form.get("category_id")) || null;
  const minQuantity = parseMin(form.get("min_quantity"));
  if (!name) return { status: "error", message: "Sin nombre" };
  if (Number.isNaN(minQuantity)) return { status: "error", message: "Pedido mínimo no válido" };
  if (!categoryId) return { status: "error", message: "Falta la categoría" };
  if (Number.isNaN(price)) return { status: "error", message: "Precio no válido" };
  const image = await readImage(form);
  if (!image) return { status: "error", message: "Falta la foto" };
  if ("error" in image) return { status: "error", message: image.error };

  const pool = getPool();
  // Un mismo nombre puede existir en varias categorías: se busca dentro de la categoría elegida
  const updated = await pool.query(
    `UPDATE products SET image=$2, image_type=$3, image_version=image_version+1, price=COALESCE($4, price),
            reference=COALESCE($5, reference), description=COALESCE($6, description), min_quantity=$8, updated_at=NOW()
      WHERE id = (SELECT id FROM products WHERE lower(name) = lower($1) AND category_id = $7 ORDER BY id LIMIT 1)`,
    [name, image.data, image.type, price, reference, description, categoryId, minQuantity]
  );
  let status: ImportResult["status"] = "updated";
  if (!updated.rowCount) {
    await pool.query(
      `INSERT INTO products (name, reference, description, price, category_id, min_quantity, image, image_type, image_version) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,1)`,
      [name, reference, description, price, categoryId, minQuantity, image.data, image.type]
    );
    status = "created";
  }
  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  return { status };
}
