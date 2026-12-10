BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS lms_enrollment_lead_unique ON siliquanta.enrollments(lead_id) WHERE lead_id IS NOT NULL;
CREATE OR REPLACE FUNCTION siliquanta.grant_enrollment(p_email text,p_name text,p_batch bigint,p_course text,p_actor text,p_lead bigint DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE sid bigint; eid bigint; st text;
BEGIN
 IF p_email IS NULL OR p_email<>lower(btrim(p_email)) OR char_length(p_email)>254 OR position('@' in p_email)<2 OR p_actor IS NULL OR p_actor='' THEN RAISE EXCEPTION 'Invalid enrolment'; END IF;
 PERFORM 1 FROM siliquanta.batches WHERE id=p_batch AND course_slug=p_course FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Batch does not match course'; END IF;
 IF p_lead IS NOT NULL THEN
 PERFORM 1 FROM siliquanta.leads WHERE id=p_lead AND lower(btrim(email))=p_email AND (course_slug IS NULL OR course_slug='' OR course_slug=p_course) AND status IN ('new','contacted','enrolled') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Enquiry does not match enrolment'; END IF;
 END IF;
 INSERT INTO siliquanta.students(email,display_name) VALUES(p_email,coalesce(p_name,'')) ON CONFLICT(email) DO NOTHING;
 SELECT id,status INTO sid,st FROM siliquanta.students WHERE email=p_email FOR UPDATE;
 IF st IS DISTINCT FROM 'active' THEN RAISE EXCEPTION 'Student is suspended'; END IF;
 INSERT INTO siliquanta.enrollments(student_id,batch_id,course_slug,lead_id,granted_by) VALUES(sid,p_batch,p_course,p_lead,p_actor) ON CONFLICT(student_id,batch_id) DO NOTHING RETURNING id INTO eid;
 IF eid IS NULL THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'enrollment.granted',eid::text);
 IF p_lead IS NOT NULL THEN
 UPDATE siliquanta.leads SET status='enrolled',updated_at=now() WHERE id=p_lead;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'lead.status.enrolled',p_lead::text);
 END IF;
 RETURN eid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.change_enrollment_access(p_id bigint,p_batch bigint,p_course text,p_expected text,p_next text,p_actor text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE eid bigint;
BEGIN
 IF p_expected NOT IN ('active','suspended','revoked') OR p_next NOT IN ('active','suspended','revoked') OR p_actor IS NULL OR p_actor='' THEN RETURN false; END IF;
 UPDATE siliquanta.enrollments SET status=p_next,updated_at=now() WHERE id=p_id AND batch_id=p_batch AND course_slug=p_course AND status=p_expected AND status<>p_next RETURNING id INTO eid;
 IF eid IS NULL THEN RETURN false; END IF;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'enrollment.'||p_next,eid::text);
 RETURN true;
END $$;
COMMIT;
