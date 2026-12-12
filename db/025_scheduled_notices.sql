BEGIN;
CREATE TABLE IF NOT EXISTS siliquanta.fee_reminder_events (
 enrollment_id bigint NOT NULL REFERENCES siliquanta.enrollments(id),
 due_on date NOT NULL,
 stage text NOT NULL CHECK(stage IN ('upcoming','due','overdue')),
 notification_id bigint REFERENCES siliquanta.portal_notifications(id),
 PRIMARY KEY(enrollment_id,due_on,stage)
);
-- Cumulative instalments less net receipts, paid earliest-first. Never remind on a fully covered due date.
CREATE OR REPLACE FUNCTION siliquanta.fee_due_balance(p_enrollment bigint,p_due date) RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
 SELECT greatest(0,coalesce(sum((v->>'amount')::bigint),0)-siliquanta.net_paid(p_enrollment))::bigint
 FROM siliquanta.fee_agreements f CROSS JOIN LATERAL jsonb_array_elements(f.installments) v
 WHERE f.enrollment_id=p_enrollment AND (v->>'due')::date<=p_due
$$;
CREATE OR REPLACE FUNCTION siliquanta.queue_fee_reminders(p_today date DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,p_limit integer DEFAULT 100) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE r record; nid bigint; n integer:=0; claimed bigint;
BEGIN
 IF p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid reminder limit'; END IF;
 FOR r IN SELECT DISTINCT e.id,e.batch_id,(v->>'due')::date AS due_on,
 CASE WHEN (v->>'due')::date<p_today THEN 'overdue' WHEN (v->>'due')::date=p_today THEN 'due' ELSE 'upcoming' END AS stage
 FROM siliquanta.fee_agreements f JOIN siliquanta.enrollments e ON e.id=f.enrollment_id JOIN siliquanta.students s ON s.id=e.student_id CROSS JOIN LATERAL jsonb_array_elements(f.installments) v
 WHERE e.status IN ('active','completed') AND s.status='active' AND (v->>'due')::date<=p_today+3 AND siliquanta.fee_due_balance(e.id,(v->>'due')::date)>0
 AND NOT EXISTS(SELECT 1 FROM siliquanta.fee_reminder_events ev WHERE ev.enrollment_id=e.id AND ev.due_on=(v->>'due')::date AND ev.stage=CASE WHEN (v->>'due')::date<p_today THEN 'overdue' WHEN (v->>'due')::date=p_today THEN 'due' ELSE 'upcoming' END)
 ORDER BY due_on,e.id LIMIT p_limit
 LOOP
  claimed:=NULL;
  INSERT INTO siliquanta.fee_reminder_events(enrollment_id,due_on,stage) VALUES(r.id,r.due_on,r.stage) ON CONFLICT DO NOTHING RETURNING enrollment_id INTO claimed;
  IF claimed IS NOT NULL THEN
   nid:=siliquanta.emit_portal_notice('student',r.batch_id,r.id,NULL,'fee.reminder','Fee instalment '||r.stage||' ('||r.due_on||'). Review your current balance in the portal.',true);
   UPDATE siliquanta.fee_reminder_events SET notification_id=nid WHERE enrollment_id=r.id AND due_on=r.due_on AND stage=r.stage;
   n:=n+1;
  END IF;
 END LOOP;
 RETURN n;
END $$;
COMMIT;
