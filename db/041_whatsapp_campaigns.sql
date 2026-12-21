-- Separate isolated database only. Do not run against the admissions database during preview.
CREATE SCHEMA IF NOT EXISTS whatsapp_campaign;
CREATE TABLE IF NOT EXISTS whatsapp_campaign.workspace (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 state jsonb NOT NULL DEFAULT '{"contacts":[],"campaigns":[],"queue":[],"messages":[],"rules":[]}'::jsonb,
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (jsonb_typeof(state)='object' AND octet_length(state::text) <= 40000000)
);
INSERT INTO whatsapp_campaign.workspace(singleton) VALUES(true) ON CONFLICT DO NOTHING;
-- Provision a restricted whatsapp_runtime role in the isolated database first.
-- GRANT USAGE ON SCHEMA whatsapp_campaign TO whatsapp_runtime;
-- GRANT SELECT, UPDATE ON whatsapp_campaign.workspace TO whatsapp_runtime;
-- No access to admissions or email campaign tables is needed.
