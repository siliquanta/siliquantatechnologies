BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.auth_audit_events (
 event_key text PRIMARY KEY CHECK(char_length(event_key)=64),
 actor text NOT NULL,
 received_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE TRIGGER auth_audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON siliquanta.auth_audit_events FOR EACH STATEMENT EXECUTE FUNCTION siliquanta.reject_audit_mutation();
CREATE OR REPLACE FUNCTION siliquanta.record_auth_event(p_key text,p_actor text,p_name text,p_email text,p_role text,p_action text,p_session_hash text,p_time timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE inserted text;
BEGIN
 IF p_action NOT IN ('auth.session.created','auth.session.ended','auth.session.removed','auth.session.revoked') OR p_actor IS NULL OR p_actor='' OR p_key !~ '^[0-9a-f]{64}$' OR p_session_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid authentication audit event'; END IF;
 INSERT INTO siliquanta.auth_audit_events(event_key,actor) VALUES(p_key,p_actor) ON CONFLICT DO NOTHING RETURNING event_key INTO inserted;
 IF inserted IS NULL THEN RETURN false; END IF;
 INSERT INTO siliquanta.audit(actor,actor_name,actor_email,actor_role,action,target,created_at) VALUES(p_actor,p_name,p_email,p_role,p_action,p_session_hash,p_time);
 RETURN true;
END $$;
COMMIT;
