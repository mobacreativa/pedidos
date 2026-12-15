-- Nueva categoría: Llaveros
INSERT INTO categories (name, position)
SELECT 'Llaveros', COALESCE(MAX(position), 0) + 1 FROM categories
 WHERE NOT EXISTS (SELECT 1 FROM categories WHERE lower(name) = lower('Llaveros'));
