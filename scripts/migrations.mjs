import { readFile, readdir } from "node:fs/promises";
import { randomBytes, scryptSync } from "node:crypto";
import pg from "pg";

// SSL en producción salvo que DATABASE_SSL=false o la URL indique sslmode=disable
export function sslEnabled() {
  if (process.env.DATABASE_SSL) return process.env.DATABASE_SSL === "true";
  return process.env.NODE_ENV === "production" && !/sslmode=disable/.test(process.env.DATABASE_URL ?? "");
}

// Mismo formato que lib/password.ts
function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

/** Aplica las migraciones pendientes y crea el primer administrador si no hay ninguno. */
export async function runMigrations({ log = console.log } = {}) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no está configurada");
  const dir = new URL("../db/migrations/", import.meta.url);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    ssl: sslEnabled() ? { rejectUnauthorized: false } : undefined,
  });

  try {
    await client.connect();
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())"
    );
    const applied = new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await readFile(new URL(file, dir), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
        log(`Migración aplicada: ${file}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    const admins = await client.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'");
    if (admins.rows[0].n === 0) {
      if (ADMIN_EMAIL && ADMIN_PASSWORD) {
        if (ADMIN_PASSWORD.length < 8) throw new Error("ADMIN_PASSWORD debe tener al menos 8 caracteres");
        await client.query(
          `INSERT INTO users (email, password_hash, role, name) VALUES ($1, $2, 'admin', 'Administrador')
           ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = EXCLUDED.password_hash, active = TRUE`,
          [ADMIN_EMAIL.trim().toLowerCase(), hashPassword(ADMIN_PASSWORD)]
        );
        log(`Administrador creado: ${ADMIN_EMAIL}`);
      } else {
        log("AVISO: no hay ningún administrador. Define ADMIN_EMAIL y ADMIN_PASSWORD y reinicia la aplicación.");
      }
    }
    log("Base de datos preparada correctamente");
  } finally {
    await client.end();
  }
}
