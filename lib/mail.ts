import "server-only";
import nodemailer from "nodemailer";

type Attachment = { filename: string; content: Buffer };
type Mail = { to: string[]; subject: string; text: string; html: string; attachments: Attachment[] };

export const mailConfigured = () => Boolean(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY || process.env.SMTP_HOST);

const from = () => process.env.MAIL_FROM || process.env.SMTP_USER || "pedidos@example.com";
// A dónde van las respuestas de los clientes (p. ej. info@mobacreativa.com)
const replyTo = () => process.env.MAIL_REPLY_TO?.trim() || undefined;

/** «Nombre <correo@dominio>» → { name, email } */
function parseAddress(value: string) {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(value);
  return m ? { name: m[1].trim() || undefined, email: m[2].trim() } : { email: value.trim() };
}

/** Envía con Brevo o Resend (API HTTP) si hay clave; si no, por SMTP. */
export async function sendMail(mail: Mail) {
  if (process.env.BREVO_API_KEY) {
    const reply = replyTo();
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: parseAddress(from()),
        to: mail.to.map((email) => ({ email })),
        replyTo: reply ? parseAddress(reply) : undefined,
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
        attachment: mail.attachments.length
          ? mail.attachments.map((a) => ({ name: a.filename, content: a.content.toString("base64") }))
          : undefined,
      }),
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return;
  }
  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: from(),
        to: mail.to,
        reply_to: replyTo(),
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        attachments: mail.attachments.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return;
  }
  if (!process.env.SMTP_HOST) throw new Error("No hay servicio de correo configurado (RESEND_API_KEY o SMTP_HOST)");
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    // Útil si el certificado del servidor de correo no coincide con SMTP_HOST (p. ej. «localhost» en cPanel)
    tls: process.env.SMTP_TLS_INSECURE === "true" ? { rejectUnauthorized: false } : undefined,
  });
  await transport.sendMail({ from: from(), replyTo: replyTo(), ...mail, to: mail.to.join(", ") });
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
