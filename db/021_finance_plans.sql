BEGIN;
ALTER TABLE siliquanta.fee_agreements ADD COLUMN IF NOT EXISTS base_paise bigint;
ALTER TABLE siliquanta.fee_agreements ADD COLUMN IF NOT EXISTS discount_paise bigint NOT NULL DEFAULT 0 CHECK(discount_paise>=0);
ALTER TABLE siliquanta.fee_agreements ADD COLUMN IF NOT EXISTS scholarship_paise bigint NOT NULL DEFAULT 0 CHECK(scholarship_paise>=0);
ALTER TABLE siliquanta.fee_agreements ADD COLUMN IF NOT EXISTS installments jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(installments)='array');
CREATE TABLE IF NOT EXISTS siliquanta.payment_refunds (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 payment_id bigint NOT NULL REFERENCES siliquanta.offline_payments(id),
 amount_paise bigint NOT NULL CHECK(amount_paise>0),
 reference text NOT NULL UNIQUE CHECK(char_length(reference) BETWEEN 3 AND 80),
 refunded_on date NOT NULL,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 5 AND 500),
 recorded_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_refunds_payment ON siliquanta.payment_refunds(payment_id);
CREATE OR REPLACE TRIGGER audit_row_metadata AFTER INSERT OR UPDATE OR DELETE ON siliquanta.payment_refunds FOR EACH ROW EXECUTE FUNCTION siliquanta.audit_row_metadata();
CREATE OR REPLACE FUNCTION siliquanta.net_paid(p_enrollment bigint) RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
 SELECT (coalesce(sum(p.amount_paise),0)-coalesce(sum((SELECT coalesce(sum(r.amount_paise),0) FROM siliquanta.payment_refunds r WHERE r.payment_id=p.id)),0))::bigint FROM siliquanta.offline_payments p WHERE p.enrollment_id=p_enrollment AND p.voided_at IS NULL
$$;
CREATE OR REPLACE FUNCTION siliquanta.set_fee_plan(p_enrollment bigint,p_base bigint,p_discount bigint,p_scholarship bigint,p_installments jsonb,p_actor text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE net bigint; planned bigint; item jsonb;
BEGIN
 PERFORM 1 FROM siliquanta.enrollments WHERE id=p_enrollment FOR UPDATE;
 IF NOT FOUND OR p_base IS NULL OR p_base NOT BETWEEN 0 AND 1000000000 OR p_discount IS NULL OR p_scholarship IS NULL OR p_discount<0 OR p_scholarship<0 OR p_discount+p_scholarship>p_base OR jsonb_typeof(p_installments) IS DISTINCT FROM 'array' OR jsonb_array_length(p_installments)>24 THEN RETURN false; END IF;
 net:=p_base-p_discount-p_scholarship;
 IF net<siliquanta.net_paid(p_enrollment) THEN RETURN false; END IF;
 planned:=0;
 FOR item IN SELECT value FROM jsonb_array_elements(p_installments) LOOP
  IF coalesce(item->>'amount','') !~ '^[0-9]{1,10}$' OR (item->>'amount')::bigint NOT BETWEEN 1 AND 1000000000 OR coalesce(item->>'due','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RETURN false; END IF;
  PERFORM (item->>'due')::date;
  planned:=planned+(item->>'amount')::bigint;
 END LOOP;
 IF jsonb_array_length(p_installments)>0 AND planned<>net THEN RETURN false; END IF;
 INSERT INTO siliquanta.fee_agreements(enrollment_id,amount_paise,base_paise,discount_paise,scholarship_paise,installments) VALUES(p_enrollment,net,p_base,p_discount,p_scholarship,p_installments)
 ON CONFLICT(enrollment_id) DO UPDATE SET amount_paise=excluded.amount_paise,base_paise=excluded.base_paise,discount_paise=excluded.discount_paise,scholarship_paise=excluded.scholarship_paise,installments=excluded.installments,updated_at=now();
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'fee.plan.updated',p_enrollment::text);
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.set_offline_fee(p_enrollment bigint,p_amount bigint,p_actor text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
BEGIN RETURN siliquanta.set_fee_plan(p_enrollment,p_amount,0,0,'[]'::jsonb,p_actor); END $$;
CREATE OR REPLACE FUNCTION siliquanta.record_offline_payment(p_enrollment bigint,p_amount bigint,p_receipt text,p_date date,p_method text,p_actor text) RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE agreed bigint; pid bigint;
BEGIN
 PERFORM 1 FROM siliquanta.enrollments WHERE id=p_enrollment FOR UPDATE;
 IF NOT FOUND OR p_amount IS NULL OR p_amount<=0 OR p_date>(now() AT TIME ZONE 'Asia/Kolkata')::date THEN RETURN NULL; END IF;
 SELECT amount_paise INTO agreed FROM siliquanta.fee_agreements WHERE enrollment_id=p_enrollment;
 IF NOT FOUND OR siliquanta.net_paid(p_enrollment)+p_amount>agreed THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.offline_payments(enrollment_id,amount_paise,receipt_no,paid_on,method,recorded_by) VALUES(p_enrollment,p_amount,p_receipt,p_date,p_method,p_actor) ON CONFLICT(receipt_no) DO NOTHING RETURNING id INTO pid;
 IF pid IS NOT NULL THEN INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'payment.recorded',pid::text); END IF;
 RETURN pid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.record_refund(p_enrollment bigint,p_payment bigint,p_amount bigint,p_reference text,p_date date,p_reason text,p_actor text) RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE available bigint; rid bigint;
BEGIN
 PERFORM 1 FROM siliquanta.enrollments WHERE id=p_enrollment FOR UPDATE;
 IF NOT FOUND OR p_amount IS NULL OR p_amount<=0 OR p_date>(now() AT TIME ZONE 'Asia/Kolkata')::date THEN RETURN NULL; END IF;
 SELECT p.amount_paise-coalesce((SELECT sum(r.amount_paise) FROM siliquanta.payment_refunds r WHERE r.payment_id=p.id),0) INTO available FROM siliquanta.offline_payments p WHERE p.id=p_payment AND p.enrollment_id=p_enrollment AND p.voided_at IS NULL AND p_date>=p.paid_on FOR UPDATE;
 IF NOT FOUND OR available<p_amount THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.payment_refunds(payment_id,amount_paise,reference,refunded_on,reason,recorded_by) VALUES(p_payment,p_amount,p_reference,p_date,p_reason,p_actor) ON CONFLICT(reference) DO NOTHING RETURNING id INTO rid;
 IF rid IS NOT NULL THEN INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'payment.refund.recorded',rid::text); END IF;
 RETURN rid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.void_payment_record(p_enrollment bigint,p_payment bigint,p_reason text,p_actor text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE pid bigint;
BEGIN
 PERFORM 1 FROM siliquanta.enrollments WHERE id=p_enrollment FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE siliquanta.offline_payments p SET voided_at=now(),void_reason=p_reason WHERE id=p_payment AND enrollment_id=p_enrollment AND voided_at IS NULL AND NOT EXISTS(SELECT 1 FROM siliquanta.payment_refunds r WHERE r.payment_id=p.id) RETURNING id INTO pid;
 IF pid IS NULL THEN RETURN false; END IF;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'payment.voided',pid::text);
 RETURN true;
END $$;
COMMIT;
