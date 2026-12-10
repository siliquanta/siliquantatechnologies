BEGIN;
ALTER TABLE siliquanta.leads ADD COLUMN IF NOT EXISTS request_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS leads_request_unique ON siliquanta.leads(request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS leads_created ON siliquanta.leads(created_at DESC);
ALTER TABLE siliquanta.notifications ADD COLUMN IF NOT EXISTS first_attempt_at timestamptz;
UPDATE siliquanta.notifications SET first_attempt_at=attempted_at WHERE attempts>0 AND first_attempt_at IS NULL;
CREATE OR REPLACE FUNCTION siliquanta.submit_lead(p_request_id uuid,p_kind text,p_name text,p_email text,p_phone text,p_course text,p_qualification text,p_message text)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE new_id bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(327516,1);
 SELECT id INTO new_id FROM siliquanta.leads WHERE request_id=p_request_id;
 IF new_id IS NOT NULL THEN RETURN new_id; END IF;
 IF (SELECT count(*) FROM siliquanta.leads WHERE email=p_email AND created_at>now()-interval '10 minutes')>=3 OR (SELECT count(*) FROM siliquanta.leads WHERE created_at>now()-interval '1 minute')>=60 THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.leads(request_id,kind,name,email,phone,course_slug,qualification,message) VALUES(p_request_id,p_kind,p_name,p_email,p_phone,p_course,p_qualification,p_message) RETURNING id INTO new_id;
 INSERT INTO siliquanta.notifications(lead_id) VALUES(new_id);
 RETURN new_id;
END $$;
DROP FUNCTION IF EXISTS siliquanta.submit_lead(text,text,text,text,text,text,text);
COMMIT;
