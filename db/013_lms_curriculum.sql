BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.batch_modules(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,batch_id bigint NOT NULL REFERENCES siliquanta.batches(id),position integer NOT NULL CHECK(position BETWEEN 1 AND 40),title text NOT NULL CHECK(char_length(title) BETWEEN 1 AND 200),detail text NOT NULL CHECK(char_length(detail) BETWEEN 1 AND 12000),UNIQUE(batch_id,position),UNIQUE(id,batch_id));
ALTER TABLE siliquanta.learning_items ADD COLUMN IF NOT EXISTS module_id bigint;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='siliquanta.learning_items'::regclass AND conname='learning_module_batch_fk') THEN ALTER TABLE siliquanta.learning_items ADD CONSTRAINT learning_module_batch_fk FOREIGN KEY(module_id,batch_id) REFERENCES siliquanta.batch_modules(id,batch_id); END IF;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.initialize_batch_modules(p_batch bigint,p_course text,p_modules jsonb,p_actor text) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE n integer;
BEGIN
 PERFORM 1 FROM siliquanta.batches WHERE id=p_batch AND course_slug=p_course FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT 1 FROM siliquanta.batch_modules WHERE batch_id=p_batch) OR jsonb_typeof(p_modules)<>'array' OR jsonb_array_length(p_modules) NOT BETWEEN 1 AND 40 THEN RETURN 0; END IF;
 INSERT INTO siliquanta.batch_modules(batch_id,position,title,detail) SELECT p_batch,ordinality::integer,value->>0,value->>1 FROM jsonb_array_elements(p_modules) WITH ORDINALITY;
 GET DIAGNOSTICS n=ROW_COUNT;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'batch.curriculum.initialized',p_batch::text);
 RETURN n;
END $$;
COMMIT;