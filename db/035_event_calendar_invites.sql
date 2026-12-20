-- Private, validated calendar uploads. Never join this table into public events or registration data.
BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.marketing_event_calendar_invites(
 event_id bigint PRIMARY KEY REFERENCES siliquanta.marketing_events(id) ON DELETE CASCADE,
 ics_text text CHECK(ics_text IS NULL OR octet_length(ics_text) BETWEEN 1 AND 65536)
);
REVOKE ALL ON siliquanta.marketing_event_calendar_invites FROM PUBLIC;
COMMIT;
-- A DBA must grant SELECT, INSERT and UPDATE on this table to the existing application
-- runtime role if separate, before activating the new admin code.
