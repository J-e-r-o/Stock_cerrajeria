-- Para borrar las que nadie usa sin tocar las recién subidas. Las que ya estaban cuentan desde hoy.
ALTER TABLE imagen ADD COLUMN creada timestamptz NOT NULL DEFAULT now();
