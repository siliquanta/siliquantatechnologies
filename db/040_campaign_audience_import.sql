-- Additive, nullable metadata. Do not run against production before release approval.
BEGIN;
ALTER TABLE campaign_mail.recipients ADD COLUMN IF NOT EXISTS audience_profile jsonb;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='campaign_mail.recipients'::regclass AND conname='audience_profile_size_check') THEN
 ALTER TABLE campaign_mail.recipients ADD CONSTRAINT audience_profile_size_check
 CHECK (audience_profile IS NULL OR (jsonb_typeof(audience_profile)='object' AND octet_length(audience_profile::text)<=4096));
 END IF;
END $$;
COMMIT;
