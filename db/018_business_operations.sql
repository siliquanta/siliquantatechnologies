BEGIN;
ALTER TABLE siliquanta.batches ADD COLUMN IF NOT EXISTS lifecycle text NOT NULL DEFAULT 'draft' CHECK(lifecycle IN ('draft','upcoming','admissions_open','ongoing','on_hold','completed','cancelled','archived'));
ALTER TABLE siliquanta.batches ADD COLUMN IF NOT EXISTS ends_on date;
ALTER TABLE siliquanta.batches ADD COLUMN IF NOT EXISTS capacity integer CHECK(capacity BETWEEN 1 AND 10000);
ALTER TABLE siliquanta.batches ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '' CHECK(char_length(description)<=2000);
ALTER TABLE siliquanta.trainers ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT '' CHECK(char_length(display_name)<=150);
CREATE TABLE IF NOT EXISTS siliquanta.portal_invitations (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 role text NOT NULL CHECK(role IN ('student','trainer')),
 email text NOT NULL CHECK(email=lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
 batch_id bigint NOT NULL REFERENCES siliquanta.batches(id),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent','failed','revoked')),
 attempts integer NOT NULL DEFAULT 0,
 delivery_generation integer NOT NULL DEFAULT 1,
 attempted_at timestamptz,
 first_attempt_at timestamptz,
 sent_at timestamptz,
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '14 days'),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(role,email,batch_id)
);
ALTER TABLE siliquanta.portal_invitations ADD COLUMN IF NOT EXISTS delivery_generation integer NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS portal_invite_pending ON siliquanta.portal_invitations(state,created_at);
-- Existing enrolment rules and legacy audit events remain intact. Invitation is committed with the enrolment.
CREATE OR REPLACE FUNCTION siliquanta.enrol_and_invite(p_email text,p_name text,p_batch bigint,p_course text,p_actor text,p_actor_name text,p_actor_email text,p_lead bigint,p_invite boolean)
RETURNS TABLE(enrollment_id bigint,invitation_id bigint) LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE eid bigint; iid bigint;
BEGIN
 eid:=siliquanta.grant_enrollment(p_email,p_name,p_batch,p_course,p_actor,p_lead);
 IF eid IS NULL THEN RETURN; END IF;
 IF p_invite THEN
  INSERT INTO siliquanta.portal_invitations(role,email,batch_id) VALUES('student',p_email,p_batch) ON CONFLICT(role,email,batch_id) DO NOTHING RETURNING id INTO iid;
 END IF;
 INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) VALUES(p_actor,'business.enrollment.granted',eid::text,p_actor_name,p_actor_email,'admin');
 IF iid IS NOT NULL THEN INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) VALUES(p_actor,'invitation.queued',iid::text,p_actor_name,p_actor_email,'admin'); END IF;
 RETURN QUERY SELECT eid,iid;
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
  INSERT INTO siliquanta.portal_invitations(role,email,batch_id) VALUES('trainer',p_email,p_batch) ON CONFLICT(role,email,batch_id) DO NOTHING RETURNING id INTO iid;
 END IF;
 INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) VALUES(p_actor,'trainer.batch.assigned',tid::text||':'||p_batch,p_actor_name,p_actor_email,'admin');
 IF iid IS NOT NULL THEN INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) VALUES(p_actor,'invitation.queued',iid::text,p_actor_name,p_actor_email,'admin'); END IF;
 RETURN QUERY SELECT tid,iid;
END $$;
COMMIT;
