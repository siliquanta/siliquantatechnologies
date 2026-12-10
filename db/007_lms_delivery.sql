BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.learning_items(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 batch_id bigint NOT NULL REFERENCES siliquanta.batches(id),
 kind text NOT NULL CHECK(kind IN ('classes','recordings','materials','labs')),
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 3 AND 160),
 description text NOT NULL DEFAULT '' CHECK(char_length(description)<=12000),
 url text CHECK(url IS NULL OR (url LIKE 'https://%' AND char_length(url)<=2000)),
 starts_at timestamptz,
 published boolean NOT NULL DEFAULT false,
 version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,batch_id),
 CHECK(kind<>'classes' OR starts_at IS NOT NULL),
 CHECK(NOT published OR kind='labs' OR url IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS learning_items_batch_kind ON siliquanta.learning_items(batch_id,kind,published,id);
CREATE TABLE IF NOT EXISTS siliquanta.learning_progress(
 enrollment_id bigint NOT NULL REFERENCES siliquanta.enrollments(id),
 item_id bigint NOT NULL,
 batch_id bigint NOT NULL,
 completed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(enrollment_id,item_id),
 FOREIGN KEY(item_id,batch_id) REFERENCES siliquanta.learning_items(id,batch_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS enrollment_batch_identity ON siliquanta.enrollments(id,batch_id);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='learning_progress_enrollment_batch_fk' AND conrelid='siliquanta.learning_progress'::regclass) THEN
 ALTER TABLE siliquanta.learning_progress ADD CONSTRAINT learning_progress_enrollment_batch_fk FOREIGN KEY(enrollment_id,batch_id) REFERENCES siliquanta.enrollments(id,batch_id);
 END IF;
END $$;
COMMIT;