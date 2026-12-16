import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getPool } from "@/db/postgres";

const COOKIE = "sesion";
const SESSION_DAYS = 30;

export type User = {
  id: number;
  username: string | null;
  email: string;
  role: "admin" | "client" | "viewer";
  name: string;
  company: string | null;
  tax_id: string | null;
  phone: string | null;
  address: string | null;
  active: boolean;
  must_change_password: boolean;
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await getPool().query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [
    hashToken(token),
    userId,
    expires,
  ]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

/** Anota un acceso del usuario (inicio de sesión). */
export async function recordLogin(userId: number) {
  await getPool().query("UPDATE users SET last_login_at = NOW(), login_count = login_count + 1 WHERE id = $1", [userId]);
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await getPool().query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  store.delete(COOKIE);
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await getPool().query<User>(
    `SELECT u.id::int AS id, u.username, u.email, u.role, u.name, u.company, u.tax_id, u.phone, u.address, u.active, u.must_change_password
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > NOW() AND u.active`,
    [hashToken(token)]
  );
  return rows[0] ?? null;
});

export const CHANGE_PASSWORD_PATH = "/cambiar-contrasena";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  // Con la contraseña provisional solo puede ir a cambiarla
  if (user.must_change_password) redirect(CHANGE_PASSWORD_PATH);
  return user;
}

/** Rol «viewer»: cliente que además puede consultar todos los pedidos en el backoffice (sin editar nada). */
export const isStaff = (user: User) => user.role === "admin" || user.role === "viewer";

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect(user.role === "viewer" ? "/admin/pedidos" : homeFor(user));
  return user;
}

/** Administrador o consulta de pedidos. */
export async function requireStaff() {
  const user = await requireUser();
  if (!isStaff(user)) redirect(homeFor(user));
  return user;
}

export const homeFor = (user: Pick<User, "role" | "must_change_password">) =>
  user.must_change_password ? CHANGE_PASSWORD_PATH : user.role === "admin" ? "/admin/pedidos" : "/catalogo";
