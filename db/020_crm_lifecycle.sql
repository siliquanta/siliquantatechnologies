BEGIN;
ALTER TABLE siliquanta.leads ADD COLUMN IF NOT EXISTS pipeline_stage text NOT NULL DEFAULT 'new' CHECK(pipeline_stage IN ('new','contacted','counselling','interested','payment_pending','admission_confirmed','enrolled','deferred','not_interested','lost','closed'));
ALTER TABLE siliquanta.leads ADD COLUMN IF NOT EXISTS archived_at timestamptz;
UPDATE siliquanta.leads SET pipeline_stage=status WHERE pipeline_stage='new' AND status<>'new';
CREATE OR REPLACE FUNCTION siliquanta.sync_lead_pipeline() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN
 IF NEW.status='enrolled' THEN NEW.pipeline_stage:='enrolled';
 ELSIF TG_OP='UPDATE' AND NEW.status<>OLD.status AND NEW.pipeline_stage=OLD.pipeline_stage THEN NEW.pipeline_stage:=NEW.status; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER sync_lead_pipeline BEFORE INSERT OR UPDATE ON siliquanta.leads FOR EACH ROW EXECUTE FUNCTION siliquanta.sync_lead_pipeline();
CREATE INDEX IF NOT EXISTS lead_pipeline_stage ON siliquanta.leads(pipeline_stage,created_at DESC);
CREATE OR REPLACE FUNCTION siliquanta.create_manual_lead(p_name text,p_email text,p_phone text,p_course text,p_qualification text,p_source text,p_priority text,p_followup timestamptz,p_note text,p_actor text) RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE lid bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(327516,1);
 IF EXISTS(SELECT 1 FROM siliquanta.leads l WHERE (p_email<>'' AND lower(btrim(l.email))=p_email) OR (p_phone<>'' AND regexp_replace(l.phone,'[^0-9]','','g')=regexp_replace(p_phone,'[^0-9]','','g'))) THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.leads(kind,name,email,phone,course_slug,qualification,source,priority,follow_up_at) VALUES('admission',p_name,p_email,p_phone,nullif(p_course,''),nullif(p_qualification,''),p_source,p_priority,p_followup) RETURNING id INTO lid;
 IF p_note<>'' THEN INSERT INTO siliquanta.lead_notes(lead_id,actor,body) VALUES(lid,p_actor,p_note); END IF;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'lead.manual.created',lid::text);
 RETURN lid;
END $$;
COMMIT;
