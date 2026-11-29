-- Ospiti che si sono aggiunti da soli dall'app ("Non trovi il tuo nome? Aggiungilo")
ALTER TABLE guests ADD COLUMN self_registered INTEGER NOT NULL DEFAULT 0;
