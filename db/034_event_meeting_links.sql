-- Private session details must not be read by the public catalogue or registration queries.
BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.marketing_event_meeting_links(
 event_id bigint PRIMARY KEY REFERENCES siliquanta.marketing_events(id) ON DELETE CASCADE,
 meeting_url text CHECK(meeting_url IS NULL OR (char_length(meeting_url) BETWEEN 9 AND 2048 AND left(meeting_url,8)='https://'))
);
REVOKE ALL ON siliquanta.marketing_event_meeting_links FROM PUBLIC;
COMMIT;
-- For deployments with a separate runtime role, the DBA must grant SELECT, INSERT and UPDATE
-- on this table to the existing application runtime role before activating the new admin code.
