-- Historical rounds are class-scoped because legacy labels are not always valid event dates.
ALTER TABLE season_classes ADD COLUMN scores_counted INTEGER CHECK(scores_counted >= 0);
ALTER TABLE season_classes ADD COLUMN published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1));
ALTER TABLE season_classes ADD COLUMN historical INTEGER NOT NULL DEFAULT 0 CHECK(historical IN (0,1));
ALTER TABLE season_entries ADD COLUMN source_row INTEGER;
ALTER TABLE season_entries ADD COLUMN published_total INTEGER;
ALTER TABLE season_entries ADD COLUMN published_total_raw TEXT;
CREATE TABLE scoring_rounds (
  id TEXT PRIMARY KEY, year INTEGER NOT NULL, class_id TEXT NOT NULL,
  ordinal INTEGER NOT NULL CHECK(ordinal > 0), label TEXT NOT NULL,
  FOREIGN KEY(year,class_id) REFERENCES season_classes(year,class_id),
  UNIQUE(year,class_id,ordinal)
);
CREATE TABLE scoring_cells (
  round_id TEXT NOT NULL REFERENCES scoring_rounds(id),
  entry_id TEXT NOT NULL REFERENCES season_entries(id),
  points INTEGER CHECK(points >= 0), raw TEXT NOT NULL,
  PRIMARY KEY(round_id,entry_id)
);
CREATE INDEX scoring_rounds_season ON scoring_rounds(year,class_id,ordinal);
CREATE INDEX scoring_cells_entry ON scoring_cells(entry_id);
