BEGIN;
-- A student belongs to a verified account, not to a browser-supplied email.
CREATE TABLE IF NOT EXISTS siliquanta.students (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email text NOT NULL UNIQUE CHECK(email=lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254 AND position('@' in email)>1),
 display_name text NOT NULL DEFAULT '' CHECK(char_length(display_name)<=150),
 clerk_user_id text UNIQUE CHECK(clerk_user_id IS NULL OR char_length(clerk_user_id) BETWEEN 1 AND 255),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
-- Preserve the course identity of a batch once it has enrolments.
CREATE UNIQUE INDEX IF NOT EXISTS lms_batch_course_identity ON siliquanta.batches(id,course_slug);
CREATE TABLE IF NOT EXISTS siliquanta.enrollments (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 student_id bigint NOT NULL REFERENCES siliquanta.students(id),
 batch_id bigint NOT NULL,
 course_slug text NOT NULL,
 lead_id bigint REFERENCES siliquanta.leads(id),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','completed','revoked')),
 granted_by text NOT NULL CHECK(char_length(granted_by)>0),
 granted_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(student_id,batch_id),
 FOREIGN KEY(batch_id,course_slug) REFERENCES siliquanta.batches(id,course_slug)
);
CREATE INDEX IF NOT EXISTS lms_enrollments_batch ON siliquanta.enrollments(batch_id,status,student_id);
CREATE INDEX IF NOT EXISTS lms_enrollments_student ON siliquanta.enrollments(student_id,status);
-- Call only from the trusted server after verifying Clerk's current primary email.
-- First claim binds an existing student record to an immutable Clerk user ID.
-- A different account cannot claim it later, even with a matching email.
CREATE OR REPLACE FUNCTION siliquanta.claim_student(p_email text,p_clerk_id text)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE matched_id bigint;
BEGIN
 IF p_email IS NULL OR p_clerk_id IS NULL OR char_length(p_clerk_id) NOT BETWEEN 1 AND 255 THEN RETURN NULL; END IF;
 SELECT s.id INTO matched_id FROM siliquanta.students s
 WHERE s.email=lower(btrim(p_email)) AND s.clerk_user_id=p_clerk_id AND s.status='active';
 IF matched_id IS NOT NULL THEN RETURN matched_id; END IF;
 UPDATE siliquanta.students s SET clerk_user_id=p_clerk_id,updated_at=now()
 WHERE s.email=lower(btrim(p_email)) AND s.clerk_user_id IS NULL AND s.status='active'
 AND EXISTS(SELECT 1 FROM siliquanta.enrollments e WHERE e.student_id=s.id AND e.status IN ('active','completed'))
 RETURNING s.id INTO matched_id;
 IF matched_id IS NOT NULL THEN
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_clerk_id,'student.identity_bound',matched_id::text);
 END IF;
 RETURN matched_id;
EXCEPTION WHEN unique_violation THEN RETURN NULL;
END $$;
COMMIT;
