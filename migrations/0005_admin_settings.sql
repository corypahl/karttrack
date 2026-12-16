-- Season-specific class labels keep historical class names intact.
ALTER TABLE season_classes ADD COLUMN display_name TEXT;
-- scores_counted = 0 means count every race; positive values count the best N.
-- Existing positive historical values remain unchanged.
