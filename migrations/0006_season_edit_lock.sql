-- Preserve source totals independently of the editable results.
ALTER TABLE seasons ADD COLUMN edits_unlocked INTEGER NOT NULL DEFAULT 0 CHECK(edits_unlocked IN (0,1));
ALTER TABLE season_entries ADD COLUMN totals_recalculated INTEGER NOT NULL DEFAULT 0 CHECK(totals_recalculated IN (0,1));
