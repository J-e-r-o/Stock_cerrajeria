-- Las pantallas ya no lo piden. Los que ya tienen uno lo conservan.
ALTER TABLE almacen ALTER COLUMN codigo DROP NOT NULL;
ALTER TABLE categoria ALTER COLUMN codigo DROP NOT NULL;
