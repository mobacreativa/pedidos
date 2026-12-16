-- CIF/NIF del cliente en cada pedido (lo indica al confirmar)
ALTER TABLE orders ADD COLUMN customer_tax_id VARCHAR(40);
