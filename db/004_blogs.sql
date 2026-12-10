BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.blog_posts(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 slug text UNIQUE NOT NULL CHECK(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug)<=120),
 title text NOT NULL CHECK(char_length(title) BETWEEN 3 AND 160),
 excerpt text NOT NULL CHECK(char_length(excerpt)<=300),
 body text NOT NULL CHECK(char_length(body)<=40000),
 category text NOT NULL CHECK(category IN ('VLSI fundamentals','Physical design','Design verification','Analog layout','Career guidance','Company updates')),
 cover text NOT NULL CHECK(cover IN ('physical-design','design-verification','analog-layout','practice')),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 published_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now(),
 version integer NOT NULL DEFAULT 1,
 CHECK(status<>'published' OR (published_at IS NOT NULL AND char_length(trim(body))>=30 AND char_length(trim(excerpt))>=10))
);
CREATE INDEX IF NOT EXISTS blog_public_index ON siliquanta.blog_posts(published_at DESC,id DESC) WHERE status='published';
COMMIT;
