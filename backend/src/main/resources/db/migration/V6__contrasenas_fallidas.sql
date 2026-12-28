-- Contraseñas equivocadas seguidas: a las 100 hay que elegir otra desde el correo de recuperación.
ALTER TABLE users ADD COLUMN failed_passwords integer NOT NULL DEFAULT 0;
