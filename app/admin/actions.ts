"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/db/postgres";
import { requireAdmin } from "@/lib/auth";
import { isEmail, optionalText, requiredText } from "@/lib/config";
import { sendOrderEmails } from "@/lib/notify";
import { getOrder } from "@/lib/orders";
import { MIN_PASSWORD_LENGTH, hashPassword } from "@/lib/password";
import type { FormState } from "../actions";

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "23505";

function userFields(form: FormData) {
  return {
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
  if (!isEmail(f.email)) return { error: "El correo no es válido." };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  let id: number;
  try {
    const { rows } = await getPool().query<{ id: number }>(
      `INSERT INTO users (email, password_hash, role, name, company, tax_id, phone, address)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id::int AS id`,
      [f.email, await hashPassword(password), f.role, f.name, f.company, f.tax_id, f.phone, f.address]
    );
    id = rows[0].id;
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Ya existe un usuario con ese correo." };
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
  if (!isEmail(f.email)) return { error: "El correo no es válido." };
  if (id === admin.id && (f.role !== "admin" || !active))
    return { error: "No puedes quitarte el rol de administrador ni desactivar tu propia cuenta." };
  try {
    await getPool().query(
      `UPDATE users SET email=$2, role=$3, name=$4, company=$5, tax_id=$6, phone=$7, address=$8, active=$9, updated_at=NOW()
        WHERE id=$1`,
      [id, f.email, f.role, f.name, f.company, f.tax_id, f.phone, f.address, active]
    );
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Ya existe otro usuario con ese correo." };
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
    active: form.get("active") === "on",
  };
}

export async function createProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const f = productFields(form);
  if (!f.name) return { error: "El nombre es obligatorio." };
  const image = await readImage(form);
  if (image && "error" in image) return { error: image.error };
  await getPool().query(
    `INSERT INTO products (name, reference, description, active, image, image_type, image_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [f.name, f.reference, f.description, f.active, image?.data ?? null, image?.type ?? null, image ? 1 : 0]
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
  const image = await readImage(form);
  if (image && "error" in image) return { error: image.error };
  const pool = getPool();
  await pool.query("UPDATE products SET name=$2, reference=$3, description=$4, active=$5, updated_at=NOW() WHERE id=$1", [
    id, f.name, f.reference, f.description, f.active,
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
