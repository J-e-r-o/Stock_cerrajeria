-- Con el prefijo del país y sin espacios: +59891022933. contacto sigue siendo el nombre de la persona.
ALTER TABLE proveedor ADD COLUMN telefonos varchar(255)[] NOT NULL DEFAULT '{}';
