-- Only the admin editor and gated blog cover routes should read image bytes.
BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.blog_custom_covers(
 post_id bigint PRIMARY KEY REFERENCES siliquanta.blog_posts(id) ON DELETE CASCADE,
 image_data text CHECK(image_data IS NULL OR char_length(image_data) BETWEEN 1 AND 699052)
);
REVOKE ALL ON siliquanta.blog_custom_covers FROM PUBLIC;
COMMIT;
-- Before activating the new code, grant SELECT, INSERT and UPDATE on this table
-- to the existing application runtime role if it is separate from the schema owner.
