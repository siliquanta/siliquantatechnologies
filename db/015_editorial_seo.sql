BEGIN;
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS author_name text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS author_role text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS reviewer_name text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS references_text text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS review_required boolean NOT NULL DEFAULT true;
UPDATE siliquanta.blog_posts SET review_required=false WHERE status='published' AND author_name='' AND reviewed_at IS NULL;
COMMIT;