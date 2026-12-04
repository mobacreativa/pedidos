import { Pool } from "pg";

// SSL en producción salvo que DATABASE_SSL=false o la URL indique sslmode=disable
function sslEnabled() {
  if (process.env.DATABASE_SSL) return process.env.DATABASE_SSL === "true";
  return process.env.NODE_ENV === "production" && !/sslmode=disable/.test(process.env.DATABASE_URL ?? "");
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
