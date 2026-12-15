-- Nuevos nombres de las categorías (mismos productos y clientes asignados)
UPDATE categories SET name = 'Pitos Expositor Nombre e Imán' WHERE lower(name) = lower('Pitos expositor con imán 2026');
UPDATE categories SET name = 'Pitos Pequeños con Imán' WHERE lower(name) = lower('Pitos expositor con imán 2027');
UPDATE categories SET name = 'Pitos Grandes' WHERE lower(name) = lower('Pitos grandes');
