-- precio_unitario sigue siempre en pesos, así informes y precios no cambian. Vacías en las compras en pesos.
ALTER TABLE movimiento
    ADD COLUMN cotizacion_dolar numeric(10, 4),
    ADD CONSTRAINT movimiento_cotizacion_check
        CHECK (cotizacion_dolar IS NULL OR (cotizacion_dolar > 0 AND tipo = 'entrada'));
ALTER TABLE movimiento_linea ADD COLUMN precio_dolares numeric(12, 2);
