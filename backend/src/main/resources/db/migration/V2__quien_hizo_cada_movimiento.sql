-- Copia y no una referencia a users: el movimiento tiene que decir quién fue aunque después se borre el usuario.
-- Vacías en los movimientos anteriores a este cambio.
ALTER TABLE movimiento
    ADD COLUMN usuario_nombre varchar(255),
    ADD COLUMN usuario_email varchar(255);
