BEGIN;
-- Cover session fields absent from the generic row audit. Never capture descriptions,
-- private meeting links, calendar contents or registration information here.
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
 INSERT INTO siliquanta.audit(actor,action,target,before_value,after_value) VALUES(
  p_actor,'marketing.event.updated',p_id::text,
  jsonb_build_object('kind',ev.kind,'title',ev.title,'course_slug',ev.course_slug,'starts_at',ev.starts_at,'capacity',ev.capacity,'published',ev.published),
  jsonb_build_object('kind',p_kind,'title',p_title,'course_slug',p_course,'starts_at',p_starts,'capacity',p_capacity,'published',p_published,
   'description_changed',ev.description IS DISTINCT FROM p_description)
 );
 RETURN true;
END $$;
COMMIT;