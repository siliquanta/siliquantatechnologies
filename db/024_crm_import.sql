BEGIN;
CREATE OR REPLACE FUNCTION siliquanta.import_manual_leads(p_rows jsonb,p_actor text) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE r jsonb; n integer:=0; lid bigint;
BEGIN
 IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid import size'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  lid:=siliquanta.create_manual_lead(r->>'name',r->>'email',r->>'phone',r->>'course',r->>'qualification',r->>'source',r->>'priority',(r->>'followup')::timestamptz,r->>'note',p_actor);
  IF lid IS NOT NULL THEN n:=n+1; END IF;
 END LOOP;
 RETURN n;
END $$;
COMMIT;
