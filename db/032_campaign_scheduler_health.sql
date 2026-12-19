-- Additive scheduler health marker, independent of campaign and admissions data.
BEGIN;
CREATE TABLE IF NOT EXISTS campaign_mail.scheduler_health (
  singleton boolean PRIMARY KEY CHECK(singleton),
  last_seen timestamptz NOT NULL
);
REVOKE ALL ON TABLE campaign_mail.scheduler_health FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON TABLE campaign_mail.scheduler_health TO campaign_runtime;
COMMIT;
