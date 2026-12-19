CREATE TABLE IF NOT EXISTS saves (
  owner TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  write_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  payload TEXT NOT NULL
);
