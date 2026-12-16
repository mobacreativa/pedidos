-- Pedidos anulados por el administrador (se conservan, marcados con la fecha de anulación)
ALTER TABLE orders ADD COLUMN cancelled_at TIMESTAMPTZ;
