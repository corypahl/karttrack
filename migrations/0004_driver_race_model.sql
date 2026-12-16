-- Retain any foundation-era data without allowing two live results models.
ALTER TABLE race_results RENAME TO legacy_event_results;
ALTER TABLE scoring_cells RENAME TO race_results;
ALTER TABLE scoring_rounds ADD COLUMN event_id TEXT REFERENCES events(id);
CREATE UNIQUE INDEX scoring_rounds_event_class ON scoring_rounds(event_id,year,class_id) WHERE event_id IS NOT NULL;
ALTER TABLE season_entries ADD COLUMN source_name TEXT;
CREATE TABLE driver_aliases (
 driver_id TEXT NOT NULL REFERENCES drivers(id),
 alias TEXT NOT NULL,
 PRIMARY KEY(driver_id,alias)
);
CREATE TABLE import_batches (
 id TEXT PRIMARY KEY,
 source TEXT NOT NULL,
 imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE season_entries ADD COLUMN import_batch_id TEXT REFERENCES import_batches(id);
CREATE TRIGGER result_scope_insert BEFORE INSERT ON race_results
WHEN NOT EXISTS(SELECT 1 FROM scoring_rounds r JOIN season_entries e ON e.year=r.year AND e.class_id=r.class_id WHERE r.id=NEW.round_id AND e.id=NEW.entry_id)
BEGIN SELECT RAISE(ABORT,'Result must belong to the same season and class'); END;
CREATE TRIGGER result_scope_update BEFORE UPDATE OF round_id,entry_id ON race_results
WHEN NOT EXISTS(SELECT 1 FROM scoring_rounds r JOIN season_entries e ON e.year=r.year AND e.class_id=r.class_id WHERE r.id=NEW.round_id AND e.id=NEW.entry_id)
BEGIN SELECT RAISE(ABORT,'Result must belong to the same season and class'); END;
CREATE TRIGGER round_event_insert BEFORE INSERT ON scoring_rounds
WHEN NEW.event_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM events WHERE id=NEW.event_id AND substr(date,1,4)=CAST(NEW.year AS TEXT) AND type='points' AND status='scheduled')
BEGIN SELECT RAISE(ABORT,'Round requires a scheduled points event in the same season'); END;
CREATE TRIGGER round_event_update BEFORE UPDATE OF event_id,year ON scoring_rounds
WHEN NEW.event_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM events WHERE id=NEW.event_id AND substr(date,1,4)=CAST(NEW.year AS TEXT) AND type='points' AND status='scheduled')
BEGIN SELECT RAISE(ABORT,'Round requires a scheduled points event in the same season'); END;
CREATE TRIGGER event_has_results BEFORE UPDATE OF date,type,status ON events
WHEN EXISTS(SELECT 1 FROM scoring_rounds WHERE event_id=OLD.id) AND (NEW.type!='points' OR NEW.status!='scheduled' OR substr(NEW.date,1,4)!=substr(OLD.date,1,4))
BEGIN SELECT RAISE(ABORT,'Event has results; cannot cancel, change type or move to another season'); END;
