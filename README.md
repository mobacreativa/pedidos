# Pedido Fácil

Aplicación responsive de pedidos de comida construida con Next.js y PostgreSQL.

## Funcionalidades

- Carta con búsqueda y categorías.
- Carrito adaptable a ordenador, tablet y móvil.
- Cálculo de subtotal, envío y promociones.
- Formulario de entrega y creación segura del pedido.
- Persistencia de pedidos y líneas de pedido en PostgreSQL.

## Desarrollo local

Requiere Node.js 22 o superior y una base de datos PostgreSQL.

```bash
pnpm install
cp .env.example .env.local
pnpm db:migrate
pnpm dev
```

Configura `DATABASE_URL` en `.env.local` antes de crear pedidos.

## Railway

1. Añade un servicio PostgreSQL al proyecto.
2. Crea `DATABASE_URL` en el servicio web como referencia a la variable del servicio PostgreSQL.
3. Despliega el repositorio. Railway ejecutará la migración antes de iniciar la aplicación.
4. Genera el dominio público desde la sección Networking.
