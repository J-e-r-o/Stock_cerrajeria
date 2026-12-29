-- Igual que en proveedor (V7)
ALTER TABLE cliente ADD COLUMN telefonos varchar(255)[] NOT NULL DEFAULT '{}';
