-- Foto su R2: versione web (1600 px) e anteprima fuori dal database, per non riempire D1 con i caricamenti post-evento
ALTER TABLE photos ADD COLUMN web_key TEXT;
ALTER TABLE photos ADD COLUMN thumb_key TEXT;
