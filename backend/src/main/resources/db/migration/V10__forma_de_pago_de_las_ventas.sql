-- Vacía en las ventas anteriores a este cambio: solo se guardaba el precio cobrado.
ALTER TABLE movimiento
    ADD COLUMN forma_pago varchar(255),
    ADD CONSTRAINT movimiento_forma_pago_check
        CHECK (forma_pago IS NULL OR (tipo = 'venta' AND forma_pago IN ('efectivo', 'tarjeta')));
