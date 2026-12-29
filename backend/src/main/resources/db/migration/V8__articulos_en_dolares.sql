-- La moneda del precio de compra y de los de venta. Los movimientos y los cierres siguen siempre en pesos.
ALTER TABLE articulo ADD COLUMN moneda varchar(255) NOT NULL DEFAULT 'pesos' CHECK (moneda IN ('pesos', 'dolares'));
