-- Additive, nullable. Existing campaigns remain plain text.
-- Apply only to the approved campaign database before deploying the hybrid editor.
BEGIN;
ALTER TABLE campaign_mail.campaigns ADD COLUMN IF NOT EXISTS branding_json jsonb;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='campaign_branding_size_check' AND conrelid='campaign_mail.campaigns'::regclass) THEN
    ALTER TABLE campaign_mail.campaigns ADD CONSTRAINT campaign_branding_size_check CHECK (branding_json IS NULL OR (jsonb_typeof(branding_json)='object' AND octet_length(branding_json::text)<=850000));
  END IF;
END $$;
COMMIT;
