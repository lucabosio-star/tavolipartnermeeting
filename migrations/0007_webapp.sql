-- Webapp evento: domande e risposte, foto
CREATE TABLE IF NOT EXISTS questions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id   INTEGER,
  author     TEXT NOT NULL DEFAULT '',
  text       TEXT NOT NULL,
  answer     TEXT,
  answered   INTEGER NOT NULL DEFAULT 0,
  hidden     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS photos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id   INTEGER,
  author     TEXT NOT NULL DEFAULT '',
  mime       TEXT NOT NULL DEFAULT 'image/jpeg',
  size       INTEGER NOT NULL DEFAULT 0,
  width      INTEGER, height INTEGER,
  data       BLOB NOT NULL,
  thumb      BLOB,
  hidden     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_photos_created ON photos(created_at);
