-- Domande: approvazione da parte dell'admin e token dell'autore anonimo
ALTER TABLE questions ADD COLUMN approved INTEGER NOT NULL DEFAULT 0;
ALTER TABLE questions ADD COLUMN author_token TEXT;
