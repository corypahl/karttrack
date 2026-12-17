CREATE TABLE photo_albums (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
  cover_photo_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE album_photos (
  id TEXT PRIMARY KEY,
  album_id TEXT NOT NULL REFERENCES photo_albums(id) ON DELETE CASCADE,
  original_type TEXT NOT NULL CHECK(original_type IN ('image/jpeg','image/png','image/webp')),
  caption TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX album_photos_order ON album_photos(album_id,position,id);
CREATE INDEX photo_albums_public ON photo_albums(published,date DESC);
