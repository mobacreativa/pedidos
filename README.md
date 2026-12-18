# Portal de pedidos

Web de pedidos para clientes registrados, construida con Next.js y PostgreSQL. Funciona en móvil, tablet y ordenador.
No incluye carrito de compra ni pasarela de pago.

## Funcionalidades

**Clientes**
- Acceso con correo y contraseña (las cuentas las crea el administrador).
- Catálogo con foto de cada producto y buscador por nombre, referencia o descripción (sin distinguir acentos ni mayúsculas).
- Selección de cantidad y botón «Añadir» en cada producto.
- «Mi pedido»: revisión de cantidades, observaciones y confirmación.
- Al confirmar, el pedido se guarda y se envía en PDF por correo **al cliente y al administrador**.
- «Mis pedidos»: historial con descarga del PDF.

**Backoffice (administrador)** — `/admin`
- Usuarios: alta, edición de datos (empresa, NIF, teléfono, dirección…), cambio de contraseña, activar/desactivar y eliminar.
- Productos: alta con foto y precio (sin IVA), edición, ocultar/mostrar y eliminar.
- Importar fotos: sube muchas fotos a la vez y crea un producto por cada una a partir del nombre del archivo (p. ej. `091_MARIA_DEL_CARMEN_rosa.jpg`).
- Pedidos: listado con buscador, detalle, descarga del PDF y reenvío del correo.

## Conexión con el ERP

Al confirmar un pedido, la web lo envía al momento al ERP (`erp.mobacreativa.com`), que crea una orden de trabajo.
El aviso va firmado con HMAC-SHA256 y marca de tiempo (cabeceras `X-Moba-Timestamp` y `X-Moba-Signature`) con la clave `ERP_WEBHOOK_SECRET`, que debe coincidir con la del ERP.

- El pedido se guarda y se envía por correo aunque el ERP falle.
- En el backoffice, la columna «ERP» indica si llegó. Si hay error, el detalle muestra el motivo y el botón «Enviar al ERP». El ERP nunca crea dos órdenes del mismo pedido.
- Los pedidos anteriores a esta función quedan como «No enviado»; se pueden mandar uno a uno con ese botón.
- Sin `ERP_WEBHOOK_URL` y `ERP_WEBHOOK_SECRET`, la web funciona igual y no envía nada.

Puesta en marcha en el ERP: `DEPLOY.md` > «Pedidos de Pedidos Pitos» del repositorio `moba-erp`.

## Desarrollo local

Requiere Node.js 22 o superior y una base de datos PostgreSQL.

```bash
pnpm install
cp .env.example .env.local   # rellena DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD…
pnpm db:migrate              # crea las tablas y el primer administrador
pnpm dev
```

## Variables de entorno

| Variable | Descripción |
| --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL |
| `DATABASE_SSL` | `true`/`false` para forzar SSL (por defecto, activo en producción) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Primer administrador; se crea en la migración si no existe ninguno. `ADMIN_EMAIL` recibe además la copia de los pedidos |
| `ORDER_NOTIFY_EMAIL` | Correo(s) alternativos para la copia de los pedidos, separados por comas |
| `VAT_RATE` | Tipo de IVA en % (por defecto 21) |
| `APP_NAME` | Nombre que aparece en la web, los correos y el PDF |
| `MAIL_FROM` | Remitente de los correos, p. ej. `Pedidos <pedidos@tudominio.com>` |
| `ERP_WEBHOOK_URL`, `ERP_WEBHOOK_SECRET` | Envío automático de cada pedido al ERP (ver [Conexión con el ERP](#conexión-con-el-erp)) |
| `RESEND_API_KEY` | Envío por [Resend](https://resend.com) (recomendado en Railway) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Envío por SMTP (alternativa a Resend) |

Si no hay correo configurado, los pedidos se guardan igualmente y el backoffice muestra un aviso. Desde el detalle de un pedido se puede reenviar el correo.

> Railway bloquea el SMTP saliente en algunos planes; en ese caso usa Resend (API HTTP).

## Namecheap / cPanel

`pnpm package:cpanel` genera `dist/portal-pedidos-cpanel.zip`, listo para subir a *Setup Node.js App* de cPanel.
La aplicación crea las tablas y el administrador al arrancar. Guía paso a paso: [docs/despliegue-namecheap.md](docs/despliegue-namecheap.md).

## Railway

1. Añade un servicio PostgreSQL al proyecto.
2. En el servicio web, crea `DATABASE_URL` como referencia a la variable del servicio PostgreSQL y añade el resto de variables.
3. Despliega el repositorio. Railway ejecuta la migración antes de arrancar la aplicación (y crea el administrador).
4. Genera el dominio público desde la sección Networking.

Las fotos de los productos se guardan en la base de datos, así que no se pierden al redesplegar.
