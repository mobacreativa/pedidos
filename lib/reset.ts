import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { getPool } from "@/db/postgres";
import { APP_NAME } from "@/lib/config";
import { escapeHtml, sendMail } from "@/lib/mail";

export const RESET_MINUTES = 60;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Dirección pública de la web para el enlace del correo. Lo correcto es fijarla con APP_URL
 * (p. ej. https://pedidos.mobacreativa.com). Si no está, se usa la cabecera Host, que en Railway
 * coincide con el dominio por el que se ha entrado (no se usa X-Forwarded-Host, que puede falsearse).
 */
async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const host = (await headers()).get("host") ?? "localhost:3000";
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return `${local ? "http" : "https"}://${host}`;
}

/** Crea un enlace de un solo uso y lo envía por correo. Los enlaces anteriores de ese usuario dejan de valer. */
export async function sendResetLink(user: { id: number; email: string; name: string }) {
  const token = randomBytes(32).toString("base64url");
  const pool = getPool();
  await pool.query("DELETE FROM password_resets WHERE user_id = $1 OR expires_at < NOW() - INTERVAL '1 day'", [user.id]);
  await pool.query(
    `INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, NOW() + make_interval(mins => $3))`,
    [hashToken(token), user.id, RESET_MINUTES]
  );
  const link = `${await baseUrl()}/recuperar/${token}`;
  const html = `<div style="font-family:Arial,sans-serif;color:#222;max-width:560px">
<h2 style="margin:0 0 12px">${escapeHtml(APP_NAME)} · Nueva contraseña</h2>
<p>Hola ${escapeHtml(user.name)}:</p>
<p>Hemos recibido una solicitud para cambiar la contraseña de tu cuenta. Pulsa el botón para elegir una nueva:</p>
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#2563eb;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">Elegir nueva contraseña</a></p>
<p style="color:#666;font-size:13px">El enlace caduca en ${RESET_MINUTES} minutos y solo se puede usar una vez.<br>
Si no has sido tú, ignora este correo: tu contraseña actual sigue funcionando.</p>
<p style="color:#999;font-size:12px;word-break:break-all">Si el botón no funciona, copia esta dirección en el navegador:<br>${escapeHtml(link)}</p></div>`;
  const text = [
    `Hola ${user.name}:`,
    "",
    "Hemos recibido una solicitud para cambiar la contraseña de tu cuenta. Abre este enlace para elegir una nueva:",
    link,
    "",
    `El enlace caduca en ${RESET_MINUTES} minutos y solo se puede usar una vez.`,
    "Si no has sido tú, ignora este correo: tu contraseña actual sigue funcionando.",
  ].join("\n");
  await sendMail({ to: [user.email], subject: `${APP_NAME} · Cambia tu contraseña`, html, text, attachments: [] });
}

/** Usuario al que pertenece un enlace todavía válido (sin usar, sin caducar y con la cuenta activa). */
export async function findResetUser(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const { rows } = await getPool().query<{ id: number; name: string; username: string | null; email: string }>(
    `SELECT u.id::int AS id, u.name, u.username, u.email FROM password_resets r JOIN users u ON u.id = r.user_id
      WHERE r.token_hash = $1 AND r.used_at IS NULL AND r.expires_at > NOW() AND u.active`,
    [hashToken(token)]
  );
  return rows[0] ?? null;
}

/** Marca el enlace como usado. Devuelve false si otro ya lo había usado (doble envío). */
export async function consumeReset(token: string) {
  const { rowCount } = await getPool().query(
    "UPDATE password_resets SET used_at = NOW() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()",
    [hashToken(token)]
  );
  return rowCount === 1;
}
