-- Use only with the dedicated campaign_admissions_draft login scoped to the empty campaign_draft_access schema.
GRANT USAGE ON SCHEMA campaign_mail TO campaign_admissions_draft;
GRANT SELECT ON campaign_mail.draft_dashboard_metrics,campaign_mail.draft_dashboard_items TO campaign_admissions_draft;
GRANT INSERT (subject,body) ON campaign_mail.campaigns TO campaign_admissions_draft;
GRANT USAGE ON SEQUENCE campaign_mail.campaigns_id_seq TO campaign_admissions_draft;
