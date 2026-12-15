-- Categorías de productos y qué categorías puede ver cada cliente
CREATE TABLE categories (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX categories_name_idx ON categories (lower(name));

INSERT INTO categories (name, position) VALUES
  ('Pitos expositor con imán 2026', 1),
  ('Pitos expositor con imán 2027', 2),
  ('Pitos grandes', 3);

ALTER TABLE products ADD COLUMN category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL;
CREATE INDEX products_category_idx ON products (category_id);

-- Los productos que ya existen pasan a «Pitos expositor con imán 2026»
UPDATE products SET category_id = (SELECT id FROM categories WHERE position = 1);

CREATE TABLE user_categories (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, category_id)
);

-- Los clientes que ya existen siguen viendo lo mismo que hasta ahora
INSERT INTO user_categories (user_id, category_id)
SELECT u.id, c.id FROM users u CROSS JOIN categories c WHERE u.role = 'client' AND c.position = 1;

-- Enlaces para restablecer la contraseña (se guarda solo el hash del token)
CREATE TABLE password_resets (
  token_hash CHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);
