-- Pedido mínimo de los productos actuales según su categoría
UPDATE products SET min_quantity = 3
 WHERE category_id IN (SELECT id FROM categories WHERE lower(name) = lower('Pitos Expositor Nombre e Imán'));
UPDATE products SET min_quantity = 25
 WHERE category_id IN (SELECT id FROM categories WHERE lower(name) = lower('Pitos Pequeños con Imán'));
