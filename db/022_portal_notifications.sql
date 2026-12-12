BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.portal_notifications (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 audience text NOT NULL CHECK(audience IN ('admin','trainer','student')),
 batch_id bigint REFERENCES siliquanta.batches(id),
 enrollment_id bigint REFERENCES siliquanta.enrollments(id),
 trainer_id bigint REFERENCES siliquanta.trainers(id),
 event_type text NOT NULL,
 title text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(audience='admin' OR batch_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS portal_notice_audience ON siliquanta.portal_notifications(audience,created_at DESC);
CREATE INDEX IF NOT EXISTS portal_notice_batch ON siliquanta.portal_notifications(batch_id,id DESC);
CREATE TABLE IF NOT EXISTS siliquanta.portal_notification_reads (
 notification_id bigint NOT NULL REFERENCES siliquanta.portal_notifications(id),
 actor text NOT NULL,
 role text NOT NULL CHECK(role IN ('admin','trainer','student')),
 read_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(notification_id,actor,role)
);
CREATE TABLE IF NOT EXISTS siliquanta.portal_notice_emails (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 notification_id bigint NOT NULL REFERENCES siliquanta.portal_notifications(id),
 email text NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent','failed','skipped')),
 attempts integer NOT NULL DEFAULT 0,
 attempted_at timestamptz,
 first_attempt_at timestamptz,
 sent_at timestamptz,
 UNIQUE(notification_id,email)
);
CREATE INDEX IF NOT EXISTS portal_notice_email_state ON siliquanta.portal_notice_emails(state,id);
CREATE OR REPLACE FUNCTION siliquanta.notice_allowed(p_id bigint,p_uid text,p_email text,p_role text) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
 SELECT EXISTS(SELECT 1 FROM siliquanta.portal_notifications n WHERE n.id=p_id AND n.audience=p_role AND (
 p_role='admin' OR
 (p_role='student' AND EXISTS(SELECT 1 FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id WHERE e.batch_id=n.batch_id AND (n.enrollment_id IS NULL OR n.enrollment_id=e.id) AND e.status IN ('active','completed') AND s.status='active' AND s.clerk_user_id=p_uid AND s.email=p_email)) OR
 (p_role='trainer' AND EXISTS(SELECT 1 FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id WHERE bt.batch_id=n.batch_id AND (n.trainer_id IS NULL OR n.trainer_id=t.id) AND bt.active AND t.active AND t.clerk_user_id=p_uid AND t.email=p_email))))
$$;
CREATE OR REPLACE FUNCTION siliquanta.emit_portal_notice(p_audience text,p_batch bigint,p_enrollment bigint,p_trainer bigint,p_event text,p_title text,p_email boolean DEFAULT false) RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE nid bigint;
BEGIN
 INSERT INTO siliquanta.portal_notifications(audience,batch_id,enrollment_id,trainer_id,event_type,title) VALUES(p_audience,p_batch,p_enrollment,p_trainer,p_event,p_title) RETURNING id INTO nid;
 IF p_email AND p_audience='student' THEN
  INSERT INTO siliquanta.portal_notice_emails(notification_id,email) SELECT DISTINCT nid,s.email FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id WHERE e.batch_id=p_batch AND (p_enrollment IS NULL OR e.id=p_enrollment) AND e.status IN ('active','completed') AND s.status='active' ON CONFLICT DO NOTHING;
 ELSIF p_email AND p_audience='trainer' THEN
  INSERT INTO siliquanta.portal_notice_emails(notification_id,email) SELECT DISTINCT nid,t.email FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id WHERE bt.batch_id=p_batch AND (p_trainer IS NULL OR t.id=p_trainer) AND bt.active AND t.active ON CONFLICT DO NOTHING;
 END IF;
 RETURN nid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.portal_notice_event() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE bid bigint; changed boolean;
BEGIN
 IF TG_TABLE_NAME='leads' THEN
  IF TG_OP='INSERT' THEN PERFORM siliquanta.emit_portal_notice('admin',NULL,NULL,NULL,'lead.created','New enquiry received'); END IF;
 ELSIF TG_TABLE_NAME='enrollments' THEN
  IF TG_OP='INSERT' THEN PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NEW.id,NULL,'enrollment.granted','Course enrolment granted'); END IF;
 ELSIF TG_TABLE_NAME='batch_trainers' THEN
  IF NEW.active AND (TG_OP='INSERT' OR NOT OLD.active) THEN PERFORM siliquanta.emit_portal_notice('trainer',NEW.batch_id,NULL,NEW.trainer_id,'trainer.assigned','Training batch assigned'); END IF;
 ELSIF TG_TABLE_NAME='learning_items' THEN
  IF NEW.kind='classes' AND NEW.published THEN
   IF TG_OP='INSERT' THEN changed:=true; ELSE changed:=NOT OLD.published OR NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.duration_minutes IS DISTINCT FROM OLD.duration_minutes OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at; END IF;
   IF changed THEN
    PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NULL,NULL,'class.schedule','Class schedule updated: '||NEW.title,true);
    PERFORM siliquanta.emit_portal_notice('trainer',NEW.batch_id,NULL,NULL,'class.schedule','Class schedule updated: '||NEW.title,true);
   END IF;
  END IF;
 ELSIF TG_TABLE_NAME='assignments' THEN
  IF NEW.published AND (TG_OP='INSERT' OR NOT OLD.published) THEN PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NULL,NULL,'assignment.published','Assignment published: '||NEW.title); END IF;
 ELSIF TG_TABLE_NAME='assignment_submissions' THEN
  IF TG_OP='INSERT' THEN PERFORM siliquanta.emit_portal_notice('trainer',NEW.batch_id,NULL,NULL,'assignment.submitted','A student submitted an assignment');
  ELSIF NEW.score IS NOT NULL AND (NEW.score IS DISTINCT FROM OLD.score OR NEW.graded_at IS DISTINCT FROM OLD.graded_at) THEN PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NEW.enrollment_id,NULL,'assignment.graded','Assignment feedback is available'); END IF;
 ELSIF TG_TABLE_NAME='assessments' THEN
  IF NEW.published AND (TG_OP='INSERT' OR NOT OLD.published) THEN PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NULL,NULL,'assessment.published','Assessment published: '||NEW.title); END IF;
  IF NEW.published AND NEW.results_released AND (TG_OP='INSERT' OR NOT OLD.results_released) THEN PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NULL,NULL,'assessment.results','Assessment results released: '||NEW.title); END IF;
 ELSIF TG_TABLE_NAME='announcements' THEN
  IF NEW.published AND (TG_OP='INSERT' OR NOT OLD.published) THEN PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NULL,NULL,'announcement.published','New batch announcement: '||NEW.title); END IF;
 ELSIF TG_TABLE_NAME='student_questions' THEN
  IF TG_OP='INSERT' THEN PERFORM siliquanta.emit_portal_notice('trainer',NEW.batch_id,NULL,NULL,'question.created','A student asked a question');
  ELSIF NEW.reply IS DISTINCT FROM OLD.reply AND NEW.reply<>'' THEN PERFORM siliquanta.emit_portal_notice('student',NEW.batch_id,NEW.enrollment_id,NULL,'question.replied','Your question has been answered'); END IF;
 ELSIF TG_TABLE_NAME='certificates' THEN
  IF TG_OP='INSERT' THEN SELECT batch_id INTO bid FROM siliquanta.enrollments WHERE id=NEW.enrollment_id; PERFORM siliquanta.emit_portal_notice('student',bid,NEW.enrollment_id,NULL,'certificate.issued','Your completion certificate is available',true); END IF;
 END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['leads','enrollments','batch_trainers','learning_items','assignments','assignment_submissions','assessments','announcements','student_questions','certificates'] LOOP
  EXECUTE format('CREATE OR REPLACE TRIGGER portal_notice_event AFTER INSERT OR UPDATE ON siliquanta.%I FOR EACH ROW EXECUTE FUNCTION siliquanta.portal_notice_event()',t);
 END LOOP;
END $$;
COMMIT;
