BEGIN;
ALTER TABLE siliquanta.portal_invitations
  ADD COLUMN IF NOT EXISTS clerk_attempt_generation integer,
  ADD COLUMN IF NOT EXISTS clerk_invitation_id text,
  ADD COLUMN IF NOT EXISTS clerk_revoked_at timestamptz;
COMMIT;
