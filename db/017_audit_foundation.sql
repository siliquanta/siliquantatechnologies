BEGIN;
-- Preserve historic entries; identity snapshots are populated by subsequent audited write paths.
ALTER TABLE siliquanta.audit ADD COLUMN IF NOT EXISTS actor_name text;
ALTER TABLE siliquanta.audit ADD COLUMN IF NOT EXISTS actor_email text;
ALTER TABLE siliquanta.audit ADD COLUMN IF NOT EXISTS actor_role text;
CREATE OR REPLACE FUNCTION siliquanta.reject_audit_mutation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN
 RAISE EXCEPTION 'Audit history is append-only' USING ERRCODE='55000';
END $$;
CREATE OR REPLACE TRIGGER audit_append_only
 BEFORE UPDATE OR DELETE OR TRUNCATE ON siliquanta.audit
 FOR EACH STATEMENT EXECUTE FUNCTION siliquanta.reject_audit_mutation();
COMMIT;
