-- Manual DBA provisioning; NEVER run as a normal application migration.
-- Create a dedicated LOGIN role separately, with a secret managed in the database console.
-- Run using psql -v runtime_role=your_runtime_role, connected as the schema owner.
-- The role must not own the database/schema/tables or inherit the owner role.
BEGIN;
REVOKE CREATE ON SCHEMA siliquanta FROM PUBLIC;
GRANT USAGE ON SCHEMA siliquanta TO :"runtime_role";
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA siliquanta TO :"runtime_role";
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA siliquanta TO :"runtime_role";
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA siliquanta TO :"runtime_role";
REVOKE UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON siliquanta.audit,siliquanta.auth_audit_events FROM :"runtime_role",PUBLIC;
REVOKE CREATE ON SCHEMA siliquanta FROM :"runtime_role";
COMMIT;
-- Verify privilege inheritance, table ownership, DDL denial and append-only triggers separately.
-- Re-run the grants/revocations after any migrations that create new tables.
-- Independently retain audit exports/backups in immutable storage controlled by another principal.
