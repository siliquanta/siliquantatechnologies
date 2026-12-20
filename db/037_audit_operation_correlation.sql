BEGIN;
-- Keep all historical entries intact. Do not backfill unverifiable operation IDs.
ALTER TABLE siliquanta.audit ADD COLUMN IF NOT EXISTS operation_id text;
ALTER TABLE siliquanta.audit ALTER COLUMN operation_id SET DEFAULT pg_current_xact_id()::text;
CREATE INDEX IF NOT EXISTS audit_operation_correlation ON siliquanta.audit(operation_id,created_at,actor,target)
 WHERE operation_id IS NOT NULL;
COMMIT;
