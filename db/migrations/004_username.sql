-- Nombre de usuario para iniciar sesión (además del correo). Se guarda en minúsculas.
ALTER TABLE users ADD COLUMN username VARCHAR(60);
CREATE UNIQUE INDEX users_username_idx ON users (username);
