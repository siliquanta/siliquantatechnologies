BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.site_content(key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE siliquanta.notifications ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
ALTER TABLE siliquanta.notifications ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE siliquanta.notifications ADD COLUMN IF NOT EXISTS attempted_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS notification_lead_unique ON siliquanta.notifications(lead_id);
CREATE INDEX IF NOT EXISTS leads_email_created ON siliquanta.leads(email,created_at DESC);
CREATE OR REPLACE FUNCTION siliquanta.submit_lead(p_kind text,p_name text,p_email text,p_phone text,p_course text,p_qualification text,p_message text)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE new_id bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_email, 0));
 IF (SELECT count(*) FROM siliquanta.leads WHERE email=p_email AND created_at>now()-interval '10 minutes')>=3 THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.leads(kind,name,email,phone,course_slug,qualification,message) VALUES(p_kind,p_name,p_email,p_phone,p_course,p_qualification,p_message) RETURNING id INTO new_id;
 INSERT INTO siliquanta.notifications(lead_id) VALUES(new_id);
 RETURN new_id;
END $$;
COMMIT;
