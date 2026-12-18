-- Install only inside the separate Campaigns database, as migration owner.
-- Prerequisites: a NOLOGIN campaign_draft_app group and a dedicated managed campaign_draft_login.
CREATE VIEW campaign_mail.draft_dashboard_metrics AS
SELECT
  (SELECT count(*)::integer FROM campaign_mail.queue WHERE state='accepted') AS sent,
  (SELECT count(*)::integer FROM campaign_mail.queue q JOIN campaign_mail.campaigns c ON c.id=q.campaign_id
    WHERE q.state IN ('queued','sending') AND c.state IN ('approved','paused')) AS pending,
  (SELECT count(*)::integer FROM campaign_mail.queue WHERE state='failed') AS failed,
  (SELECT count(*)::integer FROM campaign_mail.recipients WHERE unsubscribed_at IS NOT NULL) AS unsubscribed,
  (SELECT count(*)::integer FROM campaign_mail.attempts WHERE started_at>now()-interval '24 hours') AS attempts;
CREATE VIEW campaign_mail.draft_dashboard_items AS
SELECT id,subject,body,start_at AS created_at FROM campaign_mail.campaigns WHERE state='draft';
REVOKE ALL ON campaign_mail.draft_dashboard_metrics,campaign_mail.draft_dashboard_items FROM PUBLIC;
REVOKE CONNECT,TEMPORARY ON DATABASE neondb FROM PUBLIC;
GRANT CONNECT ON DATABASE neondb TO campaign_draft_app;
GRANT USAGE ON SCHEMA campaign_mail TO campaign_draft_app;
GRANT SELECT ON campaign_mail.draft_dashboard_metrics,campaign_mail.draft_dashboard_items TO campaign_draft_app;
GRANT INSERT (subject,body) ON campaign_mail.campaigns TO campaign_draft_app;
GRANT USAGE ON SEQUENCE campaign_mail.campaigns_id_seq TO campaign_draft_app;
GRANT campaign_draft_app TO campaign_draft_login;
GRANT CONNECT ON DATABASE neondb TO campaign_draft_login;
