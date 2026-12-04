# Despliegue en Namecheap (cPanel, plan Stellar Plus)

La web se sube como una aplicación Node.js de cPanel y usa una base de datos PostgreSQL del mismo hosting.
No hace falta usar la terminal: la aplicación crea las tablas y el administrador al arrancar.

## 0. Generar el paquete

```bash
pnpm install
pnpm package:cpanel
```

Se crea `dist/portal-pedidos-cpanel.zip`.

## 1. Base de datos PostgreSQL

cPanel → **PostgreSQL Databases**:

1. *Create New Database*: por ejemplo `pedidos`. cPanel le añade tu usuario delante: `tuusuario_pedidos`.
2. *Add New User*: por ejemplo `pedidos` → `tuusuario_pedidos`. Usa una contraseña **solo con letras y números** (los símbolos dan problemas en la URL de conexión).
3. *Add User To Database*: asigna el usuario a la base de datos y marca **ALL PRIVILEGES**.

Tu cadena de conexión será:

```
DATABASE_URL=postgresql://tuusuario_pedidos:CONTRASEÑA@localhost:5432/tuusuario_pedidos
DATABASE_SSL=false
```

## 2. Subdominio

cPanel → **Domains** (o *Subdomains*) → *Create A New Domain*: `pedidos.mobacreativa.com`.
Si el DNS de mobacreativa.com está en Namecheap, no hay que hacer nada más.
El certificado SSL lo emite AutoSSL automáticamente (cPanel → *SSL/TLS Status* para forzarlo).

## 3. Cuenta de correo para enviar los pedidos

cPanel → **Email Accounts** → *Create*: por ejemplo `pedidos@mobacreativa.com`.
En *Connect Devices* verás el servidor de salida (SMTP) y el puerto; normalmente:

```
SMTP_HOST=mail.mobacreativa.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=pedidos@mobacreativa.com
SMTP_PASS=contraseña-del-buzón
MAIL_FROM=Pedidos <pedidos@mobacreativa.com>
```

Si aparece un error de certificado al enviar, usa como `SMTP_HOST` el nombre del servidor que muestra
*Connect Devices* (algo como `server123.web-hosting.com`) o añade `SMTP_TLS_INSECURE=true`.

## 4. Crear la aplicación Node.js

cPanel → **Setup Node.js App** → *Create Application*:

| Campo | Valor |
| --- | --- |
| Node.js version | 22.x (o la más alta disponible; mínimo 20) |
| Application mode | Production |
| Application root | `portal-pedidos` |
| Application URL | `pedidos.mobacreativa.com` |
| Application startup file | `app.js` |

Pulsa **Create** y, cuando termine, **Stop App**.

> No pulses *Run NPM Install*: el paquete ya incluye todo lo necesario dentro de `server/`.

## 5. Subir los archivos

cPanel → **File Manager**:

1. Ve a tu carpeta personal (`/home/tuusuario`).
2. *Upload* → `portal-pedidos-cpanel.zip`.
3. Clic derecho → *Extract* en `/home/tuusuario`. Si pregunta, sobrescribe.
4. Comprueba que existe `/home/tuusuario/portal-pedidos/app.js` y la carpeta `server/`.

## 6. Configuración

Dentro de `portal-pedidos`, copia `env.ejemplo` como `.env` y edítalo (activa *Show Hidden Files* en
*Settings* del File Manager para ver los archivos que empiezan por punto). Como mínimo:

```
DATABASE_URL=postgresql://tuusuario_pedidos:CONTRASEÑA@localhost:5432/tuusuario_pedidos
DATABASE_SSL=false
ADMIN_EMAIL=tu-correo@mobacreativa.com
ADMIN_PASSWORD=una-contraseña-segura
APP_NAME=Moba Creativa
ORDER_NOTIFY_EMAIL=info@mobacreativa.com
```

`ORDER_NOTIFY_EMAIL` es el buzón que recibe la copia de cada pedido (puedes poner varios separados por comas).

Además, los datos de correo del paso 3. También puedes añadir estas variables en *Setup Node.js App* →
*Environment variables*; las del panel tienen prioridad sobre el `.env`.

## 7. Arrancar

*Setup Node.js App* → **Start App** (o *Restart*). Abre `https://pedidos.mobacreativa.com` y entra con
`ADMIN_EMAIL` / `ADMIN_PASSWORD`.

Los mensajes de arranque y los errores se guardan en `portal-pedidos/stderr.log`.

## Actualizar a una versión nueva

1. Genera un zip nuevo (`pnpm package:cpanel`).
2. *Stop App*, borra la carpeta `portal-pedidos/server` y extrae el zip nuevo encima (el `.env` se conserva).
3. *Start App*. Si hay cambios en la base de datos, se aplican solos al arrancar.

## Problemas frecuentes

- **«Incomplete response received from application»** o error 503: mira `stderr.log`. Lo más habitual es
  una `DATABASE_URL` incorrecta.
- **No puedo entrar como administrador**: el administrador solo se crea si no existe ninguno. Revisa
  `ADMIN_EMAIL` y `ADMIN_PASSWORD` y reinicia la aplicación.
- **Los pedidos llegan pero no los correos**: el aviso aparece en el backoffice y en el detalle del pedido
  (con el motivo). Corrige los datos SMTP, reinicia y usa *Reenviar correo*.
