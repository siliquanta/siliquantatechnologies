-- Apply after 027 to an isolated campaign database. Nothing runs on migration.
BEGIN;
ALTER TABLE campaign_mail.recipients ADD COLUMN IF NOT EXISTS display_name text;
ALTER TABLE campaign_mail.campaigns ADD COLUMN IF NOT EXISTS brochure_pdf bytea;
ALTER TABLE campaign_mail.campaigns ADD COLUMN IF NOT EXISTS brochure_sha256 text;
ALTER TABLE campaign_mail.campaigns DROP CONSTRAINT IF EXISTS campaign_brochure_size;
ALTER TABLE campaign_mail.campaigns ADD CONSTRAINT campaign_brochure_size CHECK (
  (brochure_pdf IS NULL AND brochure_sha256 IS NULL) OR (brochure_pdf IS NOT NULL AND
   octet_length(brochure_pdf) BETWEEN 10 AND 25000000 AND brochure_sha256 IS NOT NULL AND brochure_sha256 ~ '^[a-f0-9]{64}$')
);
CREATE TABLE IF NOT EXISTS campaign_mail.approved_brochures (
  sha256 text PRIMARY KEY CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 10 AND 25000000)
);
CREATE TABLE IF NOT EXISTS campaign_mail.suppressions (
  email text PRIMARY KEY CHECK (email = lower(trim(email))),
  reason text NOT NULL CHECK (reason IN ('unsubscribe','manual','hard_bounce')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO campaign_mail.suppressions(email,reason)
  SELECT email,CASE WHEN unsubscribed_at IS NOT NULL THEN 'unsubscribe' ELSE 'manual' END
  FROM campaign_mail.recipients WHERE unsubscribed_at IS NOT NULL OR suppressed_at IS NOT NULL
ON CONFLICT DO NOTHING;

DROP FUNCTION IF EXISTS campaign_mail.claim_one(integer,integer);
CREATE OR REPLACE FUNCTION campaign_mail.claim_one(day_cap integer,min_gap_seconds integer)
RETURNS TABLE(job_id bigint,campaign_id bigint,email text,attempt_no integer,subject text,body text,display_name text)
LANGUAGE plpgsql SET search_path=pg_catalog,campaign_mail AS $$
DECLARE next_id bigint;
DECLARE reserved_at timestamptz;
BEGIN
  IF day_cap IS NULL OR day_cap NOT BETWEEN 1 AND 2400 OR min_gap_seconds IS NULL OR min_gap_seconds NOT BETWEEN 5 AND 3600 THEN
    RAISE EXCEPTION 'Invalid campaign budget or throttle';
  END IF;
  -- Serialize quota and throttle reservations across all workers.
  PERFORM pg_advisory_xact_lock(20568713,78091);
  reserved_at := clock_timestamp();
  UPDATE queue q SET state='review',reason='stale_claim_outcome_unknown',finished_at=reserved_at
    WHERE q.state='sending' AND q.claimed_at<reserved_at-interval '5 minutes';
  UPDATE queue q SET state='skipped',reason='campaign_stopped',finished_at=reserved_at
    FROM campaigns c WHERE q.campaign_id=c.id AND q.state='queued' AND c.state='stopped';
  UPDATE queue q SET state='skipped',reason='recipient_suppressed',finished_at=reserved_at
    WHERE q.state='queued' AND (EXISTS (SELECT 1 FROM suppressions s WHERE s.email=q.email)
      OR EXISTS (SELECT 1 FROM recipients r WHERE r.email=q.email AND
        (r.unsubscribed_at IS NOT NULL OR r.suppressed_at IS NOT NULL)));
  UPDATE campaigns c SET state='complete' WHERE c.state='approved' AND NOT EXISTS
    (SELECT 1 FROM queue q WHERE q.campaign_id=c.id AND q.state IN ('queued','sending','review'));
  IF EXISTS (SELECT 1 FROM queue q WHERE q.state='sending' OR (q.state='review' AND q.reason='smtp_auth')
    OR (q.state='queued' AND q.reason='smtp_temporary' AND q.due_at>reserved_at)) THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM attempts a WHERE a.started_at>reserved_at-make_interval(secs=>min_gap_seconds)) OR
    (SELECT count(*) FROM attempts a WHERE a.started_at>reserved_at-interval '24 hours')>=day_cap THEN RETURN; END IF;
  SELECT q.id INTO next_id FROM queue q JOIN campaigns c ON c.id=q.campaign_id JOIN recipients r ON r.email=q.email
    WHERE q.state='queued' AND q.attempts<4 AND q.due_at<=reserved_at AND c.state='approved' AND c.start_at<=reserved_at
      AND r.unsubscribed_at IS NULL AND r.suppressed_at IS NULL AND r.consent_at<=c.approved_at
      AND NOT EXISTS (SELECT 1 FROM suppressions s WHERE s.email=q.email)
    ORDER BY q.due_at,q.id FOR UPDATE OF q SKIP LOCKED LIMIT 1;
  IF next_id IS NULL THEN RETURN; END IF;
  UPDATE queue q SET state='sending',attempts=q.attempts+1,claimed_at=reserved_at WHERE q.id=next_id;
  INSERT INTO attempts SELECT q.id,q.attempts,reserved_at FROM queue q WHERE q.id=next_id;
  RETURN QUERY SELECT q.id,q.campaign_id,q.email,q.attempts,c.subject,c.body,r.display_name
    FROM queue q JOIN campaigns c ON c.id=q.campaign_id JOIN recipients r ON r.email=q.email WHERE q.id=next_id;
END;
$$;
REVOKE ALL ON FUNCTION campaign_mail.claim_one(integer,integer) FROM PUBLIC;

CREATE OR REPLACE FUNCTION campaign_mail.unsubscribe(token_hash bytea)
RETURNS void LANGUAGE sql SET search_path=pg_catalog,campaign_mail AS $$
  WITH changed AS (
    UPDATE recipients SET unsubscribed_at=coalesce(unsubscribed_at,clock_timestamp())
      WHERE unsubscribe_token_hash=token_hash RETURNING email
  )
  INSERT INTO suppressions(email,reason) SELECT email,'unsubscribe' FROM changed
  ON CONFLICT (email) DO NOTHING;
$$;
REVOKE ALL ON FUNCTION campaign_mail.unsubscribe(bytea) FROM PUBLIC;
COMMIT;
