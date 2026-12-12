BEGIN;
ALTER TABLE siliquanta.audit ADD COLUMN IF NOT EXISTS override_reason text;
ALTER TABLE siliquanta.audit ADD COLUMN IF NOT EXISTS before_value jsonb;
ALTER TABLE siliquanta.audit ADD COLUMN IF NOT EXISTS after_value jsonb;
CREATE OR REPLACE FUNCTION siliquanta.audit_actor_snapshot() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE a jsonb;
BEGIN
 a:=nullif(current_setting('siliquanta.actor',true),'')::jsonb;
 IF a IS NOT NULL AND a->>'id'=NEW.actor THEN
  NEW.actor_name:=coalesce(NEW.actor_name,nullif(a->>'name',''));
  NEW.actor_email:=coalesce(NEW.actor_email,a->>'email');
  NEW.actor_role:=coalesce(NEW.actor_role,a->>'role');
  NEW.override_reason:=nullif(a->>'reason','');
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER audit_actor_snapshot BEFORE INSERT ON siliquanta.audit FOR EACH ROW EXECUTE FUNCTION siliquanta.audit_actor_snapshot();
-- Record only allowlisted operational metadata. Do not store PDF data, links, answers, message bodies, authentication IDs or payment secrets.
CREATE OR REPLACE FUNCTION siliquanta.audit_row_metadata() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE a jsonb; oldj jsonb; newj jsonb; keys text[]; key text; beforej jsonb:='{}'; afterj jsonb:='{}'; target_id text;
BEGIN
 a:=nullif(current_setting('siliquanta.actor',true),'')::jsonb;
 IF a IS NULL OR a->>'id' IS NULL THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END IF;
 IF TG_OP<>'INSERT' THEN oldj:=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN newj:=to_jsonb(NEW); END IF;
 IF TG_OP='UPDATE' AND oldj=newj THEN RETURN NEW; END IF;
 keys:=ARRAY['id','batch_id','enrollment_id','class_id','trainer_id','student_id','item_id','assignment_id','assessment_id','course_slug','status','lifecycle','active','published','results_released','priority','follow_up_at','starts_at','duration_minutes','due_at','opens_at','closes_at','score','max_score','amount_paise','paid_on','method','voided_at','revoked_at','cancelled_at','state','position','title','version'];
 FOREACH key IN ARRAY keys LOOP
  IF oldj ? key THEN beforej:=beforej||jsonb_build_object(key,oldj->key); END IF;
  IF newj ? key THEN afterj:=afterj||jsonb_build_object(key,newj->key); END IF;
 END LOOP;
 target_id:=coalesce(newj->>'id',oldj->>'id',newj->>'enrollment_id',oldj->>'enrollment_id',newj->>'batch_id',oldj->>'batch_id','record');
 INSERT INTO siliquanta.audit(actor,action,target,before_value,after_value) VALUES(a->>'id',TG_TABLE_NAME||'.'||lower(TG_OP),target_id,CASE WHEN TG_OP='INSERT' THEN NULL ELSE beforej END,CASE WHEN TG_OP='DELETE' THEN NULL ELSE afterj END);
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['students','enrollments','trainers','batch_trainers','batches','courses','leads','lead_notes','learning_items','batch_modules','learning_progress','assignments','assignment_submissions','assessments','assessment_attempts','attendance','announcements','student_questions','fee_agreements','offline_payments','certificates','portal_invitations','site_content','blog_posts','marketing_events'] LOOP
  EXECUTE format('CREATE OR REPLACE TRIGGER audit_row_metadata AFTER INSERT OR UPDATE OR DELETE ON siliquanta.%I FOR EACH ROW EXECUTE FUNCTION siliquanta.audit_row_metadata()',t);
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.initialize_academic_modules(p_batch bigint,p_course text,p_modules jsonb,p_actor text,p_admin boolean,p_email text) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN
 IF NOT p_admin THEN
  PERFORM 1 FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id WHERE bt.batch_id=p_batch AND bt.active AND t.active AND t.clerk_user_id=p_actor AND t.email=p_email FOR SHARE OF bt,t;
  IF NOT FOUND THEN RETURN 0; END IF;
 END IF;
 RETURN siliquanta.initialize_batch_modules(p_batch,p_course,p_modules,p_actor);
END $$;
CREATE INDEX IF NOT EXISTS audit_actor_created ON siliquanta.audit(actor,created_at DESC);
CREATE INDEX IF NOT EXISTS audit_action_created ON siliquanta.audit(action,created_at DESC);
COMMIT;
