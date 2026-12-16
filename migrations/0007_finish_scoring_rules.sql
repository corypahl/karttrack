-- Per-season position scoring presets; changing a preset never rewrites awarded scores.
CREATE TABLE finish_scoring_rules (
 year INTEGER PRIMARY KEY REFERENCES seasons(year),
 base_points TEXT NOT NULL,
 entry_bonus INTEGER NOT NULL CHECK(entry_bonus BETWEEN 0 AND 1000)
);
