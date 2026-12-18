-- Envío de cada pedido al ERP (erp.mobacreativa.com) mediante webhook firmado
ALTER TABLE orders ADD COLUMN erp_status VARCHAR(16) NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN erp_error TEXT;
ALTER TABLE orders ADD COLUMN erp_order_id TEXT;
ALTER TABLE orders ADD COLUMN erp_sent_at TIMESTAMPTZ;

-- Los pedidos anteriores no se envían solos; se pueden mandar a mano desde su detalle.
UPDATE orders SET erp_status = 'skipped', erp_error = 'Pedido anterior a la conexión con el ERP';
