-- Precios (sin IVA) en productos y pedidos. Son opcionales: un producto sin precio se muestra sin importe.
ALTER TABLE products ADD COLUMN price NUMERIC(10,2) CHECK (price >= 0);

ALTER TABLE order_items ADD COLUMN unit_price NUMERIC(10,2);

ALTER TABLE orders
  ADD COLUMN subtotal NUMERIC(12,2),
  ADD COLUMN vat_rate NUMERIC(5,2),
  ADD COLUMN vat_amount NUMERIC(12,2),
  ADD COLUMN total NUMERIC(12,2);
