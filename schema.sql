CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL,
  t TEXT NOT NULL,
  time TEXT NOT NULL,
  ts INTEGER NOT NULL,
  UNIQUE (room, ts, t)
);
CREATE INDEX IF NOT EXISTS messages_room_id ON messages (room, id);
