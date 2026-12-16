-- Registro de accesos de cada usuario
ALTER TABLE users ADD COLUMN last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN login_count INTEGER NOT NULL DEFAULT 0;

-- Datos anteriores a este cambio (aproximados): sesiones guardadas y pedidos hechos
UPDATE users u SET
  last_login_at = x.last_seen,
  login_count = GREATEST(x.sessions, 1)
FROM (
  SELECT u2.id,
         GREATEST((SELECT MAX(created_at) FROM sessions s WHERE s.user_id = u2.id),
                  (SELECT MAX(created_at) FROM orders o WHERE o.user_id = u2.id)) AS last_seen,
         (SELECT COUNT(*)::int FROM sessions s WHERE s.user_id = u2.id) AS sessions
    FROM users u2
) x
WHERE x.id = u.id AND x.last_seen IS NOT NULL;
