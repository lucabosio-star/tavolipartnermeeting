-- Foto: token dell'autore anonimo, per permettergli di eliminarle
ALTER TABLE photos ADD COLUMN owner_token TEXT;
