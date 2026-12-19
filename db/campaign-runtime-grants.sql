-- Run as migration owner only, with a dedicated LOGIN named campaign_runtime.
-- No access to admissions or student schemas is granted here.
GRANT CONNECT ON DATABASE neondb TO campaign_runtime;
GRANT USAGE ON SCHEMA campaign_mail TO campaign_runtime;
GRANT SELECT,INSERT,UPDATE ON campaign_mail.campaigns,campaign_mail.recipients,campaign_mail.queue,campaign_mail.test_attempts TO campaign_runtime;
GRANT SELECT,INSERT ON campaign_mail.attempts,campaign_mail.suppressions TO campaign_runtime;
GRANT USAGE ON SEQUENCE campaign_mail.campaigns_id_seq,campaign_mail.queue_id_seq,campaign_mail.test_attempts_id_seq TO campaign_runtime;
GRANT EXECUTE ON FUNCTION campaign_mail.claim_one(integer,integer),campaign_mail.unsubscribe(bytea),campaign_mail.reserve_test(text,integer,integer) TO campaign_runtime;

GRANT SELECT,INSERT,UPDATE ON TABLE campaign_mail.scheduler_health TO campaign_runtime;
