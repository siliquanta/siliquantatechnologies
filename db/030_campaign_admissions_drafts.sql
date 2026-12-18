-- In the admissions database, only after applying 027/028 to the new campaign_mail schema.
-- Do not revoke database-wide privileges or touch the existing admissions schemas.
CREATE SCHEMA IF NOT EXISTS campaign_draft_access;
REVOKE ALL ON SCHEMA campaign_draft_access FROM PUBLIC;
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
