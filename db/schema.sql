BEGIN;
CREATE SCHEMA IF NOT EXISTS siliquanta;
CREATE TABLE IF NOT EXISTS siliquanta.leads(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,kind text NOT NULL CHECK(kind IN ('admission','contact')),name text NOT NULL,email text NOT NULL,phone text NOT NULL DEFAULT '',course_slug text,qualification text,message text NOT NULL DEFAULT '',status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','enrolled','closed')),consent_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS siliquanta.courses(slug text PRIMARY KEY,content jsonb NOT NULL,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS siliquanta.batches(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,course_slug text NOT NULL,title text NOT NULL,starts_on date NOT NULL,schedule text NOT NULL DEFAULT '',published boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS siliquanta.audit(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor text NOT NULL,action text NOT NULL,target text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS siliquanta.notifications(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,lead_id bigint NOT NULL REFERENCES siliquanta.leads(id),state text NOT NULL DEFAULT 'pending',created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS leads_status_created ON siliquanta.leads(status,created_at DESC);
COMMIT;
