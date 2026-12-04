import { Pool } from "pg";

// SSL con la base de datos:
// - DATABASE_SSL=true/false manda siempre.
// - sslmode en la URL (disable/require) se respeta.
// - Sin SSL en conexiones locales o de red interna (localhost, *.railway.internal, *.internal).
// - En el resto, SSL en producción.
function sslEnabled() {
  if (process.env.DATABASE_SSL) return process.env.DATABASE_SSL === "true";
  const raw = process.env.DATABASE_URL ?? "";
  const mode = /[?&]sslmode=([^&]+)/.exec(raw)?.[1];
  if (mode) return mode !== "disable";
  let host = "";
  try { host = new URL(raw).hostname; } catch { /* URL no estándar */ }
  if (!host || host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".internal")) return false;
  return process.env.NODE_ENV === "production";
}

declare global { var postgresPool: Pool | undefined; }

export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no está configurada");
  if (!global.postgresPool) {
    global.postgresPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: sslEnabled() ? { rejectUnauthorized: false } : undefined,
      max: 5,
    });
  }
  return global.postgresPool;
}
