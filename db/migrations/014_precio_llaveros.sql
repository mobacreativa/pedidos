-- Llaveros: 1,60 € (sin IVA)
UPDATE products SET price = 1.60, updated_at = NOW()
 WHERE category_id = (SELECT id FROM categories WHERE lower(name) = lower('Llaveros'));
