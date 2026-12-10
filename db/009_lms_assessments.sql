BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.assessments(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,batch_id bigint NOT NULL REFERENCES siliquanta.batches(id),title text NOT NULL CHECK(char_length(title) BETWEEN 3 AND 160),instructions text NOT NULL DEFAULT '',opens_at timestamptz NOT NULL,closes_at timestamptz NOT NULL,questions jsonb NOT NULL CHECK(jsonb_typeof(questions)='array' AND jsonb_array_length(questions) BETWEEN 1 AND 50),published boolean NOT NULL DEFAULT false,results_released boolean NOT NULL DEFAULT false,CHECK(closes_at>opens_at),UNIQUE(id,batch_id));
CREATE TABLE IF NOT EXISTS siliquanta.assessment_attempts(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,assessment_id bigint NOT NULL,enrollment_id bigint NOT NULL,batch_id bigint NOT NULL,answers jsonb NOT NULL,score integer NOT NULL CHECK(score>=0),max_score integer NOT NULL CHECK(max_score>=score AND max_score>0),submitted_at timestamptz NOT NULL DEFAULT now(),UNIQUE(assessment_id,enrollment_id),FOREIGN KEY(assessment_id,batch_id) REFERENCES siliquanta.assessments(id,batch_id),FOREIGN KEY(enrollment_id,batch_id) REFERENCES siliquanta.enrollments(id,batch_id));
CREATE OR REPLACE FUNCTION siliquanta.submit_assessment(p_assessment bigint,p_enrollment bigint,p_uid text,p_email text,p_answers jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE t siliquanta.assessments%ROWTYPE; n integer; points integer:=0; i integer; attempt bigint;
BEGIN
 SELECT a.* INTO t FROM siliquanta.assessments a JOIN siliquanta.enrollments e ON e.batch_id=a.batch_id JOIN siliquanta.students s ON s.id=e.student_id WHERE a.id=p_assessment AND e.id=p_enrollment AND s.clerk_user_id=p_uid AND s.email=p_email AND s.status='active' AND e.status='active' AND a.published AND now()>=a.opens_at AND now()<a.closes_at FOR SHARE OF a,e,s;
 IF NOT FOUND THEN RETURN NULL; END IF;
 n:=jsonb_array_length(t.questions);
 IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'array' THEN RETURN NULL; END IF;
 IF jsonb_array_length(p_answers)<>n THEN RETURN NULL; END IF;
 FOR i IN 0..n-1 LOOP
 IF jsonb_typeof(p_answers->i)<>'number' OR (p_answers->>i) !~ '^[0-3]$' THEN RETURN NULL; END IF;
 IF (p_answers->>i)::integer=(t.questions->i->>'correct')::integer THEN points:=points+1; END IF;
 END LOOP;
 INSERT INTO siliquanta.assessment_attempts(assessment_id,enrollment_id,batch_id,answers,score,max_score) VALUES(t.id,p_enrollment,t.batch_id,p_answers,points,n) ON CONFLICT(assessment_id,enrollment_id) DO NOTHING RETURNING id INTO attempt;
 RETURN attempt;
END $$;
COMMIT;