BEGIN;
ALTER TABLE siliquanta.learning_items ADD COLUMN IF NOT EXISTS pdf_data bytea;
ALTER TABLE siliquanta.learning_items ADD COLUMN IF NOT EXISTS pdf_name text;
ALTER TABLE siliquanta.assignment_submissions ADD COLUMN IF NOT EXISTS pdf_data bytea;
ALTER TABLE siliquanta.assignment_submissions ADD COLUMN IF NOT EXISTS pdf_name text;
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='siliquanta.learning_items'::regclass AND contype='c' AND conname<>'learning_publish_content' AND pg_get_constraintdef(oid) LIKE '%published%url IS NOT NULL%' LOOP EXECUTE format('ALTER TABLE siliquanta.learning_items DROP CONSTRAINT %I',c.conname); END LOOP;
 FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='siliquanta.assignment_submissions'::regclass AND contype='c' AND conname<>'assignment_content_required' AND pg_get_constraintdef(oid) LIKE '%btrim(answer)%url IS NOT NULL%' LOOP EXECUTE format('ALTER TABLE siliquanta.assignment_submissions DROP CONSTRAINT %I',c.conname); END LOOP;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='siliquanta.learning_items'::regclass AND conname='learning_pdf_valid') THEN
 ALTER TABLE siliquanta.learning_items ADD CONSTRAINT learning_pdf_valid CHECK((pdf_data IS NULL AND pdf_name IS NULL) OR (kind IN ('materials','labs') AND pdf_data IS NOT NULL AND pdf_name IS NOT NULL AND octet_length(pdf_data) BETWEEN 5 AND 1572864 AND char_length(pdf_name) BETWEEN 1 AND 120 AND substring(pdf_data FROM 1 FOR 5)=decode('255044462d','hex')));
 ALTER TABLE siliquanta.learning_items ADD CONSTRAINT learning_publish_content CHECK(NOT published OR kind='labs' OR url IS NOT NULL OR pdf_data IS NOT NULL);
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='siliquanta.assignment_submissions'::regclass AND conname='assignment_pdf_valid') THEN
 ALTER TABLE siliquanta.assignment_submissions ADD CONSTRAINT assignment_pdf_valid CHECK((pdf_data IS NULL AND pdf_name IS NULL) OR (pdf_data IS NOT NULL AND pdf_name IS NOT NULL AND octet_length(pdf_data) BETWEEN 5 AND 1572864 AND char_length(pdf_name) BETWEEN 1 AND 120 AND substring(pdf_data FROM 1 FOR 5)=decode('255044462d','hex')));
 ALTER TABLE siliquanta.assignment_submissions ADD CONSTRAINT assignment_content_required CHECK(char_length(btrim(answer))>0 OR url IS NOT NULL OR pdf_data IS NOT NULL);
 END IF;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.submit_assignment(p_assignment bigint,p_enrollment bigint,p_uid text,p_email text,p_answer text,p_url text,p_pdf text,p_name text)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE bid bigint; sid bigint; file_bytes bytea;
BEGIN
 SELECT e.batch_id INTO bid FROM siliquanta.assignments a JOIN siliquanta.enrollments e ON e.batch_id=a.batch_id JOIN siliquanta.students s ON s.id=e.student_id WHERE a.id=p_assignment AND e.id=p_enrollment AND a.published AND a.due_at>now() AND e.status='active' AND s.status='active' AND s.clerk_user_id=p_uid AND s.email=p_email FOR SHARE OF a,e,s;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF p_pdf IS NOT NULL THEN file_bytes:=decode(p_pdf,'base64'); END IF;
 INSERT INTO siliquanta.assignment_submissions(assignment_id,enrollment_id,batch_id,answer,url,pdf_data,pdf_name) VALUES(p_assignment,p_enrollment,bid,p_answer,p_url,file_bytes,p_name)
 ON CONFLICT(assignment_id,enrollment_id) DO UPDATE SET answer=excluded.answer,url=excluded.url,pdf_data=coalesce(excluded.pdf_data,assignment_submissions.pdf_data),pdf_name=coalesce(excluded.pdf_name,assignment_submissions.pdf_name),submitted_at=now() WHERE assignment_submissions.score IS NULL RETURNING id INTO sid;
 RETURN sid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.complete_learning_item(p_item bigint,p_enrollment bigint,p_uid text,p_email text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE bid bigint; done bigint;
BEGIN
 SELECT e.batch_id INTO bid FROM siliquanta.learning_items i JOIN siliquanta.enrollments e ON e.batch_id=i.batch_id JOIN siliquanta.students s ON s.id=e.student_id WHERE i.id=p_item AND e.id=p_enrollment AND i.published AND i.kind IN ('materials','labs','recordings') AND e.status='active' AND s.status='active' AND s.clerk_user_id=p_uid AND s.email=p_email FOR SHARE OF i,e,s;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO siliquanta.learning_progress(enrollment_id,item_id,batch_id) VALUES(p_enrollment,p_item,bid) ON CONFLICT(enrollment_id,item_id) DO NOTHING RETURNING item_id INTO done;
 RETURN done IS NOT NULL;
END $$;
COMMIT;