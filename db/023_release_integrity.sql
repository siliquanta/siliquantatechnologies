BEGIN;
CREATE OR REPLACE FUNCTION siliquanta.protect_academic_history() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN
 IF OLD.published AND NOT NEW.published THEN
  IF TG_TABLE_NAME='assignments' THEN
   IF EXISTS(SELECT 1 FROM siliquanta.assignment_submissions WHERE assignment_id=OLD.id) THEN RAISE EXCEPTION 'Assignment has student submissions' USING ERRCODE='23514'; END IF;
  ELSIF TG_TABLE_NAME='assessments' THEN
   IF OLD.results_released OR EXISTS(SELECT 1 FROM siliquanta.assessment_attempts WHERE assessment_id=OLD.id) THEN RAISE EXCEPTION 'Assessment has student attempts or released results' USING ERRCODE='23514'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER protect_academic_history BEFORE UPDATE OF published ON siliquanta.assignments FOR EACH ROW EXECUTE FUNCTION siliquanta.protect_academic_history();
CREATE OR REPLACE TRIGGER protect_academic_history BEFORE UPDATE OF published ON siliquanta.assessments FOR EACH ROW EXECUTE FUNCTION siliquanta.protect_academic_history();
CREATE OR REPLACE FUNCTION siliquanta.change_class_schedule_verified(p_id bigint,p_batch bigint,p_course text,p_version integer,p_action text,p_starts timestamptz,p_duration integer,p_url text,p_reason text,p_actor text,p_admin boolean,p_email text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN
 IF NOT p_admin THEN
  PERFORM 1 FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id WHERE bt.batch_id=p_batch AND bt.active AND t.active AND t.clerk_user_id=p_actor AND t.email=p_email FOR SHARE OF bt,t;
  IF NOT FOUND THEN RETURN false; END IF;
 END IF;
 RETURN siliquanta.change_class_schedule(p_id,p_batch,p_course,p_version,p_action,p_starts,p_duration,p_url,p_reason,p_actor,p_admin);
END $$;
CREATE OR REPLACE FUNCTION siliquanta.grant_enrollment(p_email text,p_name text,p_batch bigint,p_course text,p_actor text,p_lead bigint DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE sid bigint; eid bigint; st text;
BEGIN
 IF p_email IS NULL OR p_email<>lower(btrim(p_email)) OR char_length(p_email)>254 OR position('@' in p_email)<2 OR p_actor IS NULL OR p_actor='' THEN RAISE EXCEPTION 'Invalid enrolment'; END IF;
 PERFORM 1 FROM siliquanta.batches WHERE id=p_batch AND course_slug=p_course FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Batch does not match course'; END IF;
 IF p_lead IS NOT NULL THEN
 PERFORM 1 FROM siliquanta.leads WHERE id=p_lead AND lower(btrim(email))=p_email AND (course_slug IS NULL OR course_slug='' OR course_slug=p_course) AND archived_at IS NULL AND status IN ('new','contacted') FOR UPDATE;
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

CREATE OR REPLACE FUNCTION siliquanta.assign_or_invite_trainer(p_email text,p_name text,p_batch bigint,p_course text,p_invite boolean,p_actor text,p_actor_name text,p_actor_email text)
RETURNS TABLE(trainer_id bigint,invitation_id bigint) LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE tid bigint; iid bigint;
BEGIN
 PERFORM 1 FROM siliquanta.batches WHERE id=p_batch AND course_slug=p_course FOR SHARE;
 IF NOT FOUND THEN RETURN; END IF;
 IF p_invite THEN
  INSERT INTO siliquanta.trainers(email,display_name) VALUES(p_email,p_name) ON CONFLICT(email) DO NOTHING;
 END IF;
 SELECT id INTO tid FROM siliquanta.trainers WHERE email=p_email AND active AND (p_invite OR clerk_user_id IS NOT NULL) FOR UPDATE;
 IF tid IS NULL THEN RETURN; END IF;
 INSERT INTO siliquanta.batch_trainers(batch_id,trainer_id,active) VALUES(p_batch,tid,true) ON CONFLICT ON CONSTRAINT batch_trainers_pkey DO UPDATE SET active=true;
 IF p_invite THEN
  INSERT INTO siliquanta.portal_invitations(role,email,batch_id) VALUES('trainer',p_email,p_batch) ON CONFLICT(role,email,batch_id) DO UPDATE SET token=gen_random_uuid(),state='pending',attempts=0,attempted_at=NULL,first_attempt_at=NULL,sent_at=NULL,expires_at=now()+interval '14 days',delivery_generation=portal_invitations.delivery_generation+1 WHERE portal_invitations.state='revoked' OR portal_invitations.expires_at<=now() RETURNING id INTO iid;
 END IF;
 INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) VALUES(p_actor,'trainer.batch.assigned',tid::text||':'||p_batch,p_actor_name,p_actor_email,'admin');
 IF iid IS NOT NULL THEN INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) VALUES(p_actor,'invitation.queued',iid::text,p_actor_name,p_actor_email,'admin'); END IF;
 RETURN QUERY SELECT tid,iid;
END $$;

CREATE OR REPLACE FUNCTION siliquanta.revoke_ineligible_student_invitation() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN
 IF NEW.status IN ('revoked','suspended') AND NEW.status IS DISTINCT FROM OLD.status THEN
  UPDATE siliquanta.portal_invitations i SET state='revoked',expires_at=now() FROM siliquanta.students s WHERE s.id=NEW.student_id AND i.role='student' AND i.email=s.email AND i.batch_id=NEW.batch_id AND i.state<>'revoked';
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER revoke_ineligible_student_invitation AFTER UPDATE OF status ON siliquanta.enrollments FOR EACH ROW EXECUTE FUNCTION siliquanta.revoke_ineligible_student_invitation();
COMMIT;
