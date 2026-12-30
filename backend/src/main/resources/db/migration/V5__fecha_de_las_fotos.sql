-- Para borrar las que nadie usa sin tocar las recién subidas. Las que ya estaban cuentan desde hoy.
CREATE TABLE IF NOT EXISTS imagen (
    id uuid PRIMARY KEY,
    datos bytea NOT NULL
);
ALTER TABLE imagen ADD COLUMN creada timestamptz NOT NULL DEFAULT now();
