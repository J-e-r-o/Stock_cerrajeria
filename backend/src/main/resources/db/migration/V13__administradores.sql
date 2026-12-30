-- Los que ya estaban podían administrar a los demás: lo siguen haciendo. Los nuevos, solo si se elige.
ALTER TABLE users ADD COLUMN admin boolean NOT NULL DEFAULT true;
ALTER TABLE users ALTER COLUMN admin SET DEFAULT false;
