-- Gruppi di persone che devono sedere allo stesso tavolo (regola admin)
CREATE TABLE IF NOT EXISTS together_groups (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
ALTER TABLE guests ADD COLUMN together_id INTEGER REFERENCES together_groups(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_guests_together ON guests(together_id);
