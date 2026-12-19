-- Apply only after 027, 028 and the applicable draft migration. Additive.
BEGIN;
ALTER TABLE campaign_mail.campaigns ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS campaign_mail.test_attempts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email text NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now(),
 state text NOT NULL DEFAULT 'sending' CHECK(state IN ('sending','accepted','failed','review')),
 reason text
);
CREATE INDEX IF NOT EXISTS campaign_test_attempts_time ON campaign_mail.test_attempts(started_at);
-- Keep the quota and throttle shared between test and campaign delivery.
CREATE OR REPLACE FUNCTION campaign_mail.reserve_test(p_email text, p_cap integer, p_gap integer)
RETURNS bigint LANGUAGE plpgsql SET search_path=pg_catalog,campaign_mail AS $$
DECLARE n bigint; t timestamptz;
BEGIN
 IF p_cap NOT BETWEEN 1 AND 2400 OR p_gap NOT BETWEEN 5 AND 3600 THEN RAISE EXCEPTION 'Invalid budget'; END IF;
 PERFORM pg_advisory_xact_lock(20568713,78091);
 t := clock_timestamp();
 UPDATE test_attempts SET state='review',reason='unknown_outcome' WHERE state='sending' AND started_at<t-interval '5 minutes';
 IF EXISTS (SELECT 1 FROM queue WHERE state='sending') OR EXISTS (SELECT 1 FROM test_attempts WHERE state='sending')
 OR EXISTS (SELECT 1 FROM attempts WHERE started_at>t-make_interval(secs=>p_gap))
 OR EXISTS (SELECT 1 FROM test_attempts WHERE started_at>t-make_interval(secs=>p_gap))
 OR ((SELECT count(*) FROM attempts WHERE started_at>t-interval '24 hours')+
 (SELECT count(*) FROM test_attempts WHERE started_at>t-interval '24 hours'))>=p_cap THEN RETURN NULL; END IF;
 INSERT INTO test_attempts(email,started_at) VALUES(p_email,t) RETURNING id INTO n;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION campaign_mail.reserve_test(text,integer,integer) FROM PUBLIC;
COMMIT;
