-- Run in the isolated campaign database after 027/028 as its migration owner.
-- psql -v runtime_role=your_existing_campaign_role -f db/campaign-runtime-grants.sql
-- Create a separate login with your DB provider; never place its password here.
BEGIN;
GRANT USAGE ON SCHEMA campaign_mail TO :"runtime_role";
GRANT SELECT ON ALL TABLES IN SCHEMA campaign_mail TO :"runtime_role";
GRANT INSERT, UPDATE ON campaign_mail.recipients, campaign_mail.campaigns, campaign_mail.queue, campaign_mail.suppressions TO :"runtime_role";
GRANT INSERT ON campaign_mail.attempts TO :"runtime_role";
GRANT USAGE ON ALL SEQUENCES IN SCHEMA campaign_mail TO :"runtime_role";
GRANT EXECUTE ON FUNCTION campaign_mail.claim_one(integer,integer), campaign_mail.unsubscribe(bytea) TO :"runtime_role";
COMMIT;
