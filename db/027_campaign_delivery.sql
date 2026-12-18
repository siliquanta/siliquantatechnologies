-- Campaign data is separate from lead notifications, authentication and student records.
-- Apply explicitly to a dedicated campaign database, never to production in a preview.
BEGIN;
CREATE SCHEMA IF NOT EXISTS campaign_mail;
REVOKE ALL ON SCHEMA campaign_mail FROM PUBLIC;
CREATE TABLE IF NOT EXISTS campaign_mail.recipients (
  email text PRIMARY KEY CHECK (email = lower(trim(email))),
  consent_at timestamptz NOT NULL,
  consent_source text NOT NULL CHECK (length(trim(consent_source)) BETWEEN 1 AND 500),
  unsubscribed_at timestamptz,
  suppressed_at timestamptz,
  unsubscribe_token_hash bytea NOT NULL UNIQUE CHECK (octet_length(unsubscribe_token_hash) = 32)
);
CREATE TABLE IF NOT EXISTS campaign_mail.campaigns (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (octet_length(body) BETWEEN 1 AND 60000),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','approved','paused','stopped','complete')),
  approved_at timestamptz,
  approved_by text,
  start_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state <> 'approved' OR (approved_at IS NOT NULL AND nullif(trim(approved_by),'') IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS campaign_mail.queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id bigint NOT NULL REFERENCES campaign_mail.campaigns(id),
  email text NOT NULL REFERENCES campaign_mail.recipients(email),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','sending','accepted','failed','review','skipped')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 4),
  due_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  finished_at timestamptz,
  reason text,
  UNIQUE(campaign_id,email)
);
-- One record per attempt, not per recipient. Reservations count even after a crash.
CREATE TABLE IF NOT EXISTS campaign_mail.attempts (
  queue_id bigint NOT NULL REFERENCES campaign_mail.queue(id),
  attempt integer NOT NULL,
  started_at timestamptz NOT NULL,
  PRIMARY KEY(queue_id,attempt)
);
CREATE INDEX IF NOT EXISTS campaign_mail_quota_time ON campaign_mail.attempts(started_at);
CREATE INDEX IF NOT EXISTS campaign_mail_due ON campaign_mail.queue(due_at,id) WHERE state='queued';

CREATE OR REPLACE FUNCTION campaign_mail.claim_one(hour_cap integer, day_cap integer)
RETURNS TABLE(job_id bigint, campaign_id bigint, email text, attempt_no integer, subject text, body text)
LANGUAGE plpgsql SET search_path=pg_catalog, campaign_mail AS $$
DECLARE next_id bigint;
DECLARE reserved_at timestamptz;
BEGIN
  IF hour_cap IS NULL OR day_cap IS NULL OR hour_cap < 1 OR day_cap < hour_cap OR day_cap > 3000 THEN
    RAISE EXCEPTION 'Invalid campaign quota';
  END IF;
  -- Transactions serialize reservations so independent workers cannot overspend quota.
  PERFORM pg_advisory_xact_lock(20568713, 78091);
  reserved_at := clock_timestamp();
  UPDATE queue q SET state='review', reason='stale_claim_outcome_unknown', finished_at=reserved_at
    WHERE q.state='sending' AND q.claimed_at < reserved_at-interval '5 minutes';
  IF EXISTS (SELECT 1 FROM queue q WHERE q.state='sending') THEN RETURN; END IF;
  -- An unresolved SMTP authentication/rate incident requires an operator review.
  IF EXISTS (SELECT 1 FROM queue q WHERE q.state='review' AND q.reason='smtp_auth') THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM queue q WHERE q.state='queued' AND q.reason='smtp_temporary' AND q.due_at > reserved_at) THEN RETURN; END IF;
  IF (SELECT count(*) FROM attempts a WHERE a.started_at > reserved_at-interval '1 hour') >= hour_cap OR
     (SELECT count(*) FROM attempts a WHERE a.started_at > reserved_at-interval '24 hours') >= day_cap THEN RETURN; END IF;
  SELECT q.id INTO next_id FROM queue q JOIN campaigns c ON c.id=q.campaign_id JOIN recipients r ON r.email=q.email
    WHERE q.state='queued' AND q.attempts < 4 AND q.due_at<=reserved_at AND c.state='approved' AND c.start_at<=reserved_at
      AND r.unsubscribed_at IS NULL AND r.suppressed_at IS NULL AND r.consent_at<=c.approved_at
    ORDER BY q.due_at,q.id FOR UPDATE OF q SKIP LOCKED LIMIT 1;
  IF next_id IS NULL THEN RETURN; END IF;
  UPDATE queue q SET state='sending', attempts=q.attempts+1, claimed_at=reserved_at WHERE q.id=next_id;
  INSERT INTO attempts SELECT q.id,q.attempts,reserved_at FROM queue q WHERE q.id=next_id;
  RETURN QUERY SELECT q.id,q.campaign_id,q.email,q.attempts,c.subject,c.body
    FROM queue q JOIN campaigns c ON c.id=q.campaign_id WHERE q.id=next_id;
END;
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA campaign_mail FROM PUBLIC;
COMMIT;
