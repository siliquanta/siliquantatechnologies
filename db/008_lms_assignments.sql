BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.assignments(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,batch_id bigint NOT NULL REFERENCES siliquanta.batches(id),
 title text NOT NULL CHECK(char_length(title) BETWEEN 3 AND 160),instructions text NOT NULL CHECK(char_length(instructions) BETWEEN 1 AND 12000),
 due_at timestamptz NOT NULL,max_score integer NOT NULL CHECK(max_score BETWEEN 1 AND 1000),published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(id,batch_id)
);
CREATE TABLE IF NOT EXISTS siliquanta.assignment_submissions(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,assignment_id bigint NOT NULL,enrollment_id bigint NOT NULL,batch_id bigint NOT NULL,
 answer text NOT NULL CHECK(char_length(answer)<=20000),url text CHECK(url IS NULL OR (url LIKE 'https://%' AND char_length(url)<=2000)),
 submitted_at timestamptz NOT NULL DEFAULT now(),score integer CHECK(score>=0),feedback text NOT NULL DEFAULT '' CHECK(char_length(feedback)<=12000),graded_at timestamptz,
 UNIQUE(assignment_id,enrollment_id),FOREIGN KEY(assignment_id,batch_id) REFERENCES siliquanta.assignments(id,batch_id),FOREIGN KEY(enrollment_id,batch_id) REFERENCES siliquanta.enrollments(id,batch_id),
 CHECK(char_length(btrim(answer))>0 OR url IS NOT NULL),CHECK((score IS NULL)=(graded_at IS NULL))
);
CREATE INDEX IF NOT EXISTS assignments_batch ON siliquanta.assignments(batch_id,published,id);
COMMIT;