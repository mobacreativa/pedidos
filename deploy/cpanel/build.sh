#!/usr/bin/env bash
# Genera dist/portal-pedidos-cpanel.zip para subir a un hosting con cPanel («Setup Node.js App»).
# Estructura del zip:
#   app.js        → archivo de arranque (Application startup file)
#   package.json  → mínimo, sin dependencias (no hace falta «Run NPM Install»)
#   server/       → servidor Next.js autónomo con sus node_modules
# Los node_modules van dentro de server/ porque el selector de Node.js de cPanel (CloudLinux)
# reserva la carpeta node_modules de la raíz de la aplicación para su entorno virtual.
set -euo pipefail
cd "$(dirname "$0")/../.."

out=dist/cpanel
stage="$out/portal-pedidos"
rm -rf -- "$out"
mkdir -p "$stage/server"
# Fuera del repositorio, para que Next.js no tome la carpeta del proyecto como raíz
src="$(mktemp -d)"
trap 'rm -rf -- "$src"' EXIT

# Se compila en una copia del proyecto con node_modules «plano» (sin enlaces simbólicos de pnpm),
# que es lo que espera el hosting y lo que permite copiar el servidor tal cual.
git ls-files -z --cached --others --exclude-standard | xargs -0 cp --parents -t "$src"
(cd "$src" && pnpm install --frozen-lockfile --config.node-linker=hoisted --reporter=silent && BUILD_STANDALONE=1 pnpm build)

# -L convierte en carpetas reales los pocos enlaces que crea Next.js (p. ej. .next/node_modules/pg-*)
find "$src/.next/standalone" -xtype l -delete
cp -rL "$src/.next/standalone/." "$stage/server/"
if find "$stage/server" -type l | grep -q .; then echo "ERROR: quedan enlaces simbólicos en el paquete" >&2; exit 1; fi
cp -r "$src/.next/static" "$stage/server/.next/static"
[ -d "$src/public" ] && cp -r "$src/public" "$stage/server/public"
mkdir -p "$stage/server/scripts" "$stage/server/db"
cp scripts/migrations.mjs "$stage/server/scripts/"
cp -r db/migrations "$stage/server/db/migrations"
# sharp no se usa (las fotos se sirven tal cual) y ocupa mucho
find "$stage/server" -type d \( -name 'sharp' -o -path '*/@img' \) -prune -exec rm -rf -- {} +

cp deploy/cpanel/app.js "$stage/app.js"
cp deploy/cpanel/LEEME.txt "$stage/LEEME.txt"
cp .env.example "$stage/env.ejemplo"
cat > "$stage/package.json" <<'JSON'
{
  "name": "portal-pedidos",
  "private": true,
  "main": "app.js",
  "scripts": { "start": "node app.js" }
}
JSON

(cd "$out" && zip -qr ../portal-pedidos-cpanel.zip portal-pedidos)
echo "Paquete creado: dist/portal-pedidos-cpanel.zip ($(du -h dist/portal-pedidos-cpanel.zip | cut -f1))"
