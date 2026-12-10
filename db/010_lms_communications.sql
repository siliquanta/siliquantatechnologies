BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.attendance(
 enrollment_id bigint NOT NULL,class_id bigint NOT NULL,batch_id bigint NOT NULL,status text NOT NULL CHECK(status IN ('present','absent','excused')),marked_at timestamptz NOT NULL DEFAULT now(),marked_by text NOT NULL,
 PRIMARY KEY(enrollment_id,class_id),FOREIGN KEY(enrollment_id,batch_id) REFERENCES siliquanta.enrollments(id,batch_id),FOREIGN KEY(class_id,batch_id) REFERENCES siliquanta.learning_items(id,batch_id)
);
CREATE TABLE IF NOT EXISTS siliquanta.announcements(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,batch_id bigint NOT NULL REFERENCES siliquanta.batches(id),title text NOT NULL CHECK(char_length(title) BETWEEN 3 AND 160),body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 12000),published boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS siliquanta.student_questions(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,enrollment_id bigint NOT NULL,batch_id bigint NOT NULL,subject text NOT NULL CHECK(char_length(subject) BETWEEN 3 AND 160),body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 12000),reply text NOT NULL DEFAULT '' CHECK(char_length(reply)<=12000),created_at timestamptz NOT NULL DEFAULT now(),replied_at timestamptz,FOREIGN KEY(enrollment_id,batch_id) REFERENCES siliquanta.enrollments(id,batch_id));
CREATE TABLE IF NOT EXISTS siliquanta.trainers(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,email text NOT NULL UNIQUE CHECK(email=lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),clerk_user_id text UNIQUE,active boolean NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS siliquanta.batch_trainers(batch_id bigint NOT NULL REFERENCES siliquanta.batches(id),trainer_id bigint NOT NULL REFERENCES siliquanta.trainers(id),active boolean NOT NULL DEFAULT true,PRIMARY KEY(batch_id,trainer_id));
CREATE OR REPLACE FUNCTION siliquanta.claim_trainer(p_email text,p_uid text) RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE tid bigint;
BEGIN
 IF p_email IS NULL OR p_uid IS NULL OR p_uid='' THEN RETURN NULL; END IF;
 SELECT id INTO tid FROM siliquanta.trainers WHERE email=p_email AND clerk_user_id=p_uid AND active;
 IF tid IS NOT NULL THEN RETURN tid; END IF;
 UPDATE siliquanta.trainers SET clerk_user_id=p_uid WHERE email=p_email AND clerk_user_id IS NULL AND active AND EXISTS(SELECT 1 FROM siliquanta.batch_trainers b WHERE b.trainer_id=trainers.id AND b.active) RETURNING id INTO tid;
 IF tid IS NOT NULL THEN INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_uid,'trainer.identity_bound',tid::text); END IF;
 RETURN tid;
EXCEPTION WHEN unique_violation THEN RETURN NULL;
END $$;
COMMIT;