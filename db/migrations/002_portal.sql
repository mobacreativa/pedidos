-- Portal de pedidos: usuarios, sesiones, productos con foto y pedidos.
-- Las tablas del MVP anterior (carta de comida) se conservan renombradas.
ALTER TABLE IF EXISTS order_items RENAME TO legacy_order_items;
ALTER TABLE IF EXISTS orders RENAME TO legacy_orders;
ALTER INDEX IF EXISTS orders_created_at_idx RENAME TO legacy_orders_created_at_idx;
ALTER INDEX IF EXISTS order_items_order_id_idx RENAME TO legacy_order_items_order_id_idx;

CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(254) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'client' CHECK (role IN ('admin', 'client')),
  name VARCHAR(160) NOT NULL,
  company VARCHAR(160),
  tax_id VARCHAR(40),
  phone VARCHAR(40),
  address TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX sessions_user_id_idx ON sessions(user_id);

CREATE TABLE products (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  reference VARCHAR(80),
  description TEXT,
  image BYTEA,
  image_type VARCHAR(40),
  image_version INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  order_number VARCHAR(32) UNIQUE,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  -- Copia de los datos del cliente en el momento del pedido
  customer_name VARCHAR(160) NOT NULL,
  customer_company VARCHAR(160),
  customer_email VARCHAR(254) NOT NULL,
  customer_phone VARCHAR(40),
  customer_address TEXT,
  notes TEXT,
  total_units INTEGER NOT NULL,
  email_status VARCHAR(16) NOT NULL DEFAULT 'pending',
  email_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX orders_created_at_idx ON orders(created_at DESC);
CREATE INDEX orders_user_id_idx ON orders(user_id);

CREATE TABLE order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id BIGINT REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(200) NOT NULL,
  product_reference VARCHAR(80),
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX order_items_order_id_idx ON order_items(order_id);
