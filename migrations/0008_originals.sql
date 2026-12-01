-- Originali su R2 e selezione delle foto migliori
ALTER TABLE photos ADD COLUMN original_key TEXT;
ALTER TABLE photos ADD COLUMN original_size INTEGER NOT NULL DEFAULT 0;
ALTER TABLE photos ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;
