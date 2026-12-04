"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/db/postgres";
import { requireAdmin } from "@/lib/auth";
import { isEmail, optionalText, requiredText } from "@/lib/config";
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
const USERNAME_ERROR = "El usuario de acceso debe tener entre 3 y 60 caracteres: letras sin tildes, números, punto, guion o guion bajo, sin espacios.";

const USERNAME_RE = /^[a-z0-9._-]{3,60}$/;

function userFields(form: FormData) {
  return {
    username: requiredText(form, "username", 60).toLowerCase(),
    email: requiredText(form, "email", 254).toLowerCase(),
    name: requiredText(form, "name", 160),
    company: optionalText(form, "company", 160),
    tax_id: optionalText(form, "tax_id", 40),
    phone: optionalText(form, "phone", 40),
    address: optionalText(form, "address", 1000),
    role: form.get("role") === "admin" ? "admin" : "client",
  };
}

// ───────────── Usuarios ─────────────

export async function createUser(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const f = userFields(form);
  const password = String(form.get("password") ?? "");
  if (!f.name) return { error: "El nombre es obligatorio." };
  if (!USERNAME_RE.test(f.username)) return { error: USERNAME_ERROR };
  if (!isEmail(f.email)) return { error: "El correo no es válido." };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  let id: number;
  try {
    const { rows } = await getPool().query<{ id: number }>(
      `INSERT INTO users (username, email, password_hash, role, name, company, tax_id, phone, address)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id::int AS id`,
      [f.username, f.email, await hashPassword(password), f.role, f.name, f.company, f.tax_id, f.phone, f.address]
    );
    id = rows[0].id;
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
  if (!USERNAME_RE.test(f.username)) return { error: USERNAME_ERROR };
  if (!isEmail(f.email)) return { error: "El correo no es válido." };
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
  await getPool().query("UPDATE users SET password_hash=$2, updated_at=NOW() WHERE id=$1", [id, await hashPassword(password)]);
  // Cierra las sesiones abiertas de ese usuario (salvo la tuya si te cambias la tuya)
  if (id !== admin.id) await getPool().query("DELETE FROM sessions WHERE user_id = $1", [id]);
  return { ok: "Contraseña actualizada." };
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

function productFields(form: FormData) {
  return {
    name: requiredText(form, "name", 200),
    reference: optionalText(form, "reference", 80),
    description: optionalText(form, "description", 2000),
    price: parsePrice(String(form.get("price") ?? "")),
    active: form.get("active") === "on",
  };
}

export async function createProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const f = productFields(form);
  if (!f.name) return { error: "El nombre es obligatorio." };
  if (Number.isNaN(f.price)) return { error: "El precio no es válido. Escríbelo así: 1,80" };
  const image = await readImage(form);
  if (image && "error" in image) return { error: image.error };
  await getPool().query(
    `INSERT INTO products (name, reference, description, price, active, image, image_type, image_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [f.name, f.reference, f.description, f.price, f.active, image?.data ?? null, image?.type ?? null, image ? 1 : 0]
  );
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
  const image = await readImage(form);
  if (image && "error" in image) return { error: image.error };
  const pool = getPool();
  await pool.query("UPDATE products SET name=$2, reference=$3, description=$4, price=$5, active=$6, updated_at=NOW() WHERE id=$1", [
    id, f.name, f.reference, f.description, f.price, f.active,
  ]);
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

// ───────────── Importación masiva de fotos ─────────────

export type ImportResult = { status: "created" | "updated" | "error"; message?: string };

/** Crea un producto a partir de una foto o, si ya existe uno con el mismo nombre, actualiza su foto y su precio. */
export async function importProduct(form: FormData): Promise<ImportResult> {
  await requireAdmin();
  const name = requiredText(form, "name", 200);
  const reference = optionalText(form, "reference", 80);
  const description = optionalText(form, "description", 2000);
  const price = parsePrice(String(form.get("price") ?? ""));
  if (!name) return { status: "error", message: "Sin nombre" };
  if (Number.isNaN(price)) return { status: "error", message: "Precio no válido" };
  const image = await readImage(form);
  if (!image) return { status: "error", message: "Falta la foto" };
  if ("error" in image) return { status: "error", message: image.error };

  const pool = getPool();
  const updated = await pool.query(
    `UPDATE products SET image=$2, image_type=$3, image_version=image_version+1, price=COALESCE($4, price),
            reference=COALESCE($5, reference), description=COALESCE($6, description), updated_at=NOW()
      WHERE id = (SELECT id FROM products WHERE lower(name) = lower($1) ORDER BY id LIMIT 1)`,
    [name, image.data, image.type, price, reference, description]
  );
  let status: ImportResult["status"] = "updated";
  if (!updated.rowCount) {
    await pool.query(
      `INSERT INTO products (name, reference, description, price, image, image_type, image_version) VALUES ($1,$2,$3,$4,$5,$6,1)`,
      [name, reference, description, price, image.data, image.type]
    );
    status = "created";
  }
  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  return { status };
}
