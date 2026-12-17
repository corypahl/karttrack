CREATE TABLE facebook_feed (
 id INTEGER PRIMARY KEY CHECK(id=1),
 page_id TEXT NOT NULL,
 posts_json TEXT NOT NULL DEFAULT '[]',
 last_success TEXT,
 last_attempt TEXT NOT NULL,
 status TEXT NOT NULL
);
