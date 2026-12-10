BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.marketing_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,kind text NOT NULL CHECK(kind IN ('webinar','demo')),title text NOT NULL CHECK(char_length(title) BETWEEN 3 AND 160),description text NOT NULL CHECK(char_length(description) BETWEEN 1 AND 4000),course_slug text,starts_at timestamptz NOT NULL,capacity integer NOT NULL CHECK(capacity BETWEEN 1 AND 10000),published boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),version integer NOT NULL DEFAULT 1);
ALTER TABLE siliquanta.leads ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'website';
ALTER TABLE siliquanta.leads ADD COLUMN IF NOT EXISTS campaign text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.leads ADD COLUMN IF NOT EXISTS follow_up_at timestamptz;
ALTER TABLE siliquanta.leads ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'normal';
CREATE TABLE IF NOT EXISTS siliquanta.event_registrations(event_id bigint NOT NULL REFERENCES siliquanta.marketing_events(id),lead_id bigint NOT NULL UNIQUE REFERENCES siliquanta.leads(id),phone text NOT NULL,PRIMARY KEY(event_id,phone));
CREATE TABLE IF NOT EXISTS siliquanta.lead_notes(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,lead_id bigint NOT NULL REFERENCES siliquanta.leads(id),actor text NOT NULL,body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 2000),created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS leads_followup ON siliquanta.leads(follow_up_at) WHERE status IN ('new','contacted') AND follow_up_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS lead_notes_lead ON siliquanta.lead_notes(lead_id,id DESC);
CREATE OR REPLACE FUNCTION siliquanta.submit_marketing_lead(p_request uuid,p_source text,p_name text,p_email text,p_phone text,p_course text,p_campaign text,p_event bigint)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE lid bigint; ev siliquanta.marketing_events%ROWTYPE; existing siliquanta.leads%ROWTYPE;
BEGIN
 IF p_source NOT IN ('brochure','webinar','demo') OR p_phone !~ '^[+]?[0-9]{7,15}$' OR p_name IS NULL OR char_length(p_name) NOT BETWEEN 2 AND 100 OR p_email IS NULL OR char_length(p_email)>254 OR char_length(p_campaign)>120 OR (p_source='brochure')<>(p_event IS NULL) THEN RETURN 'invalid'; END IF;
 PERFORM pg_advisory_xact_lock(327516,1);
 SELECT * INTO existing FROM siliquanta.leads WHERE request_id=p_request;
 IF FOUND THEN
 IF existing.source=p_source AND existing.phone=p_phone AND existing.email=p_email AND (p_event IS NULL OR EXISTS(SELECT 1 FROM siliquanta.event_registrations r WHERE r.lead_id=existing.id AND r.event_id=p_event)) THEN RETURN 'ok:'||existing.id; END IF;
 RETURN 'invalid';
 END IF;
 IF p_event IS NOT NULL THEN
 SELECT * INTO ev FROM siliquanta.marketing_events WHERE id=p_event FOR UPDATE;
 IF NOT FOUND OR NOT ev.published OR ev.starts_at<=now() OR ev.kind<>p_source THEN RETURN 'unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM siliquanta.event_registrations WHERE event_id=p_event AND phone=p_phone) THEN RETURN 'duplicate'; END IF;
 IF (SELECT count(*) FROM siliquanta.event_registrations WHERE event_id=p_event)>=ev.capacity THEN RETURN 'unavailable'; END IF;
 p_course:=ev.course_slug;
 END IF;
 IF (SELECT count(*) FROM siliquanta.leads WHERE phone=p_phone AND created_at>now()-interval '10 minutes')>=3 OR (p_email<>'' AND (SELECT count(*) FROM siliquanta.leads WHERE email=p_email AND created_at>now()-interval '10 minutes')>=3) OR (SELECT count(*) FROM siliquanta.leads WHERE created_at>now()-interval '1 minute')>=60 THEN RETURN 'limited'; END IF;
 INSERT INTO siliquanta.leads(request_id,kind,name,email,phone,course_slug,message,source,campaign,follow_up_at) VALUES(p_request,'contact',p_name,p_email,p_phone,p_course,CASE WHEN p_event IS NULL THEN 'Requested free brochure and roadmap' ELSE 'Registered for '||ev.title END,p_source,p_campaign,now()+interval '1 day') RETURNING id INTO lid;
 INSERT INTO siliquanta.notifications(lead_id) VALUES(lid);
 IF p_event IS NOT NULL THEN INSERT INTO siliquanta.event_registrations(event_id,lead_id,phone) VALUES(p_event,lid,p_phone); END IF;
 RETURN 'ok:'||lid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.update_marketing_event(p_id bigint,p_version integer,p_kind text,p_title text,p_description text,p_course text,p_starts timestamptz,p_capacity integer,p_published boolean,p_actor text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE ev siliquanta.marketing_events%ROWTYPE; n bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(327516,1);
 SELECT * INTO ev FROM siliquanta.marketing_events WHERE id=p_id AND version=p_version FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT count(*) INTO n FROM siliquanta.event_registrations WHERE event_id=p_id;
 IF p_capacity<n OR (n>0 AND (ev.kind<>p_kind OR ev.starts_at<>p_starts OR ev.course_slug IS DISTINCT FROM p_course)) OR (p_published AND p_starts<=now()) THEN RETURN false; END IF;
 UPDATE siliquanta.marketing_events SET kind=p_kind,title=p_title,description=p_description,course_slug=p_course,starts_at=p_starts,capacity=p_capacity,published=p_published,version=version+1 WHERE id=p_id;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'marketing.event.updated',p_id::text);
 RETURN true;
END $$;
COMMIT;