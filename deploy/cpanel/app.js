/* eslint-disable @typescript-eslint/no-require-imports -- cPanel carga este archivo como CommonJS */
// Archivo de arranque para cPanel («Setup Node.js App» → Application startup file: app.js).
// 1) Carga la configuración del archivo .env de esta carpeta (si existe).
// 2) Aplica las migraciones de la base de datos (crea las tablas y el primer administrador).
// 3) Arranca el servidor de Next.js, que está en la carpeta server/.
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

process.env.NODE_ENV = "production";
// En algunos servidores HOSTNAME trae el nombre de la máquina; Next.js lo usaría para escuchar.
process.env.HOSTNAME = "0.0.0.0";

// Las variables definidas en el panel de cPanel tienen prioridad sobre el archivo .env
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

const log = (...args) => console.log(new Date().toISOString(), ...args);
const serverDir = path.join(__dirname, "server");
const load = (file) => import(pathToFileURL(path.join(serverDir, file)).href);

load("scripts/migrations.mjs")
  .then(({ runMigrations }) => runMigrations({ log }))
  .catch((error) => log("ERROR en la migración de la base de datos:", error))
  .then(() => {
    log("Arrancando la aplicación…");
    return load("server.js");
  })
  .catch((error) => {
    log("ERROR al arrancar la aplicación:", error);
    process.exit(1);
  });
