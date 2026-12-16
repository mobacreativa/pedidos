-- Obliga a cambiar la contraseña provisional en el primer acceso
ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT false;
