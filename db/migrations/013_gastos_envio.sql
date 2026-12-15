-- Gastos de envío del pedido (sin IVA). NULL en los pedidos anteriores a este cambio.
ALTER TABLE orders ADD COLUMN shipping_cost NUMERIC(10,2) CHECK (shipping_cost >= 0);
