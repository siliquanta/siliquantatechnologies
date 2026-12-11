BEGIN;
ALTER TABLE siliquanta.learning_items ADD COLUMN IF NOT EXISTS duration_minutes integer NOT NULL DEFAULT 60 CHECK(duration_minutes BETWEEN 5 AND 480);
ALTER TABLE siliquanta.learning_items ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE siliquanta.learning_items ADD COLUMN IF NOT EXISTS schedule_note text NOT NULL DEFAULT '' CHECK(char_length(schedule_note)<=2000);
CREATE OR REPLACE FUNCTION siliquanta.enforce_attendance_class() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN
 PERFORM 1 FROM siliquanta.learning_items WHERE id=NEW.class_id AND batch_id=NEW.batch_id AND kind='classes' AND published AND cancelled_at IS NULL AND starts_at<=now() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Attendance requires a published, non-cancelled class that has started' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER attendance_valid_class BEFORE INSERT OR UPDATE ON siliquanta.attendance FOR EACH ROW EXECUTE FUNCTION siliquanta.enforce_attendance_class();
CREATE OR REPLACE FUNCTION siliquanta.change_class_schedule(p_id bigint,p_batch bigint,p_course text,p_version integer,p_action text,p_starts timestamptz,p_duration integer,p_url text,p_reason text,p_actor text,p_admin boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE cls siliquanta.learning_items%ROWTYPE; old_time text; new_time text; notice text;
BEGIN
 IF p_action NOT IN ('cancel','reschedule') OR p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 3 AND 2000 THEN RETURN false; END IF;
 SELECT i.* INTO cls FROM siliquanta.learning_items i JOIN siliquanta.batches b ON b.id=i.batch_id WHERE i.id=p_id AND i.batch_id=p_batch AND b.course_slug=p_course AND i.kind='classes' AND i.published AND i.version=p_version FOR UPDATE OF i;
 IF NOT FOUND THEN RETURN false; END IF;
 IF NOT p_admin THEN
 PERFORM 1 FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id WHERE bt.batch_id=p_batch AND bt.active AND t.active AND t.clerk_user_id=p_actor FOR SHARE OF bt,t;
 IF NOT FOUND THEN RETURN false; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM siliquanta.attendance WHERE class_id=p_id) THEN RETURN false; END IF;
 IF cls.cancelled_at IS NULL AND cls.starts_at<=now() THEN RETURN false; END IF;
 old_time:=to_char(cls.starts_at AT TIME ZONE 'Asia/Kolkata','DD Mon YYYY HH24:MI')||' IST';
 IF p_action='cancel' THEN
 IF cls.cancelled_at IS NOT NULL THEN RETURN false; END IF;
 UPDATE siliquanta.learning_items SET cancelled_at=now(),schedule_note=p_reason,version=version+1,updated_at=now() WHERE id=p_id;
 notice:='Class: '||cls.title||E'\nOriginal time: '||old_time||E'\nCancelled. Reason: '||p_reason;
 ELSE
 IF p_starts IS NULL OR p_starts<=now() OR p_duration IS NULL OR p_duration NOT BETWEEN 5 AND 480 OR p_url IS NULL OR p_url NOT LIKE 'https://%' OR char_length(p_url)>2000 THEN RETURN false; END IF;
 UPDATE siliquanta.learning_items SET starts_at=p_starts,duration_minutes=p_duration,url=p_url,cancelled_at=NULL,schedule_note=p_reason,version=version+1,updated_at=now() WHERE id=p_id;
 new_time:=to_char(p_starts AT TIME ZONE 'Asia/Kolkata','DD Mon YYYY HH24:MI')||' IST';
 notice:='Class: '||cls.title||E'\nPrevious time: '||old_time||E'\nNew time: '||new_time||' ('||p_duration||' min)'||E'\nReason: '||p_reason||E'\nOpen Live classes for the updated joining link.';
 END IF;
 INSERT INTO siliquanta.announcements(batch_id,title,body,published) VALUES(p_batch,CASE WHEN p_action='cancel' THEN 'Class cancelled' ELSE 'Class rescheduled' END,notice,true);
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'class.'||p_action,p_id::text);
 RETURN true;
END $$;
COMMIT;