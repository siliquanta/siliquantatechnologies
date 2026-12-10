BEGIN;
ALTER TABLE siliquanta.enrollments ADD COLUMN IF NOT EXISTS completed_at timestamptz;
CREATE TABLE IF NOT EXISTS siliquanta.fee_agreements(enrollment_id bigint PRIMARY KEY REFERENCES siliquanta.enrollments(id),amount_paise bigint NOT NULL CHECK(amount_paise BETWEEN 0 AND 1000000000),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS siliquanta.offline_payments(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,enrollment_id bigint NOT NULL REFERENCES siliquanta.enrollments(id),amount_paise bigint NOT NULL CHECK(amount_paise BETWEEN 1 AND 1000000000),receipt_no text NOT NULL UNIQUE CHECK(receipt_no=upper(btrim(receipt_no)) AND char_length(receipt_no) BETWEEN 3 AND 80),paid_on date NOT NULL,method text NOT NULL CHECK(method IN ('cash','bank_transfer','upi','other')),recorded_by text NOT NULL,voided_at timestamptz,void_reason text,created_at timestamptz NOT NULL DEFAULT now(),CHECK((voided_at IS NULL)=(void_reason IS NULL)));
CREATE TABLE IF NOT EXISTS siliquanta.certificates(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,enrollment_id bigint NOT NULL REFERENCES siliquanta.enrollments(id),verification_code uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),student_name text NOT NULL CHECK(char_length(btrim(student_name)) BETWEEN 1 AND 150),course_title text NOT NULL CHECK(char_length(course_title) BETWEEN 3 AND 200),issued_at timestamptz NOT NULL DEFAULT now(),issued_by text NOT NULL,revoked_at timestamptz,revocation_reason text,CHECK((revoked_at IS NULL)=(revocation_reason IS NULL)));
CREATE UNIQUE INDEX IF NOT EXISTS certificate_one_valid ON siliquanta.certificates(enrollment_id) WHERE revoked_at IS NULL;
CREATE OR REPLACE FUNCTION siliquanta.set_offline_fee(p_enrollment bigint,p_amount bigint,p_actor text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE paid bigint;
BEGIN
 PERFORM 1 FROM siliquanta.enrollments WHERE id=p_enrollment FOR UPDATE;
 IF NOT FOUND OR p_amount IS NULL OR p_amount<0 OR p_amount>1000000000 THEN RETURN false; END IF;
 SELECT coalesce(sum(amount_paise),0) INTO paid FROM siliquanta.offline_payments WHERE enrollment_id=p_enrollment AND voided_at IS NULL;
 IF p_amount<paid THEN RETURN false; END IF;
 INSERT INTO siliquanta.fee_agreements(enrollment_id,amount_paise) VALUES(p_enrollment,p_amount) ON CONFLICT(enrollment_id) DO UPDATE SET amount_paise=excluded.amount_paise,updated_at=now();
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'fee.agreement.updated',p_enrollment::text);
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.record_offline_payment(p_enrollment bigint,p_amount bigint,p_receipt text,p_date date,p_method text,p_actor text) RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE agreed bigint; paid bigint; pid bigint;
BEGIN
 PERFORM 1 FROM siliquanta.enrollments WHERE id=p_enrollment FOR UPDATE;
 IF NOT FOUND OR p_amount IS NULL OR p_amount<=0 OR p_date>(now() AT TIME ZONE 'Asia/Kolkata')::date THEN RETURN NULL; END IF;
 SELECT amount_paise INTO agreed FROM siliquanta.fee_agreements WHERE enrollment_id=p_enrollment;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT coalesce(sum(amount_paise),0) INTO paid FROM siliquanta.offline_payments WHERE enrollment_id=p_enrollment AND voided_at IS NULL;
 IF paid+p_amount>agreed THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.offline_payments(enrollment_id,amount_paise,receipt_no,paid_on,method,recorded_by) VALUES(p_enrollment,p_amount,p_receipt,p_date,p_method,p_actor) ON CONFLICT(receipt_no) DO NOTHING RETURNING id INTO pid;
 IF pid IS NOT NULL THEN INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'payment.recorded',pid::text); END IF;
 RETURN pid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.issue_completion(p_enrollment bigint,p_name text,p_title text,p_actor text) RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE cid bigint; st text;
BEGIN
 SELECT status INTO st FROM siliquanta.enrollments WHERE id=p_enrollment FOR UPDATE;
 IF NOT FOUND OR st NOT IN ('active','completed') THEN RETURN NULL; END IF;
 INSERT INTO siliquanta.certificates(enrollment_id,student_name,course_title,issued_by) VALUES(p_enrollment,p_name,p_title,p_actor) ON CONFLICT(enrollment_id) WHERE revoked_at IS NULL DO NOTHING RETURNING id INTO cid;
 IF cid IS NULL THEN RETURN NULL; END IF;
 UPDATE siliquanta.enrollments SET status='completed',completed_at=coalesce(completed_at,now()),updated_at=now() WHERE id=p_enrollment;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'certificate.issued',cid::text),(p_actor,'enrollment.completed',p_enrollment::text);
 RETURN cid;
END $$;
CREATE OR REPLACE FUNCTION siliquanta.change_enrollment_access(p_id bigint,p_batch bigint,p_course text,p_expected text,p_next text,p_actor text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,siliquanta AS $$
DECLARE eid bigint;
BEGIN
 IF p_expected NOT IN ('active','suspended','revoked','completed') OR p_next NOT IN ('active','suspended','revoked') OR p_actor IS NULL OR p_actor='' THEN RETURN false; END IF;
 UPDATE siliquanta.enrollments SET status=CASE WHEN p_next='active' AND completed_at IS NOT NULL THEN 'completed' ELSE p_next END,updated_at=now() WHERE id=p_id AND batch_id=p_batch AND course_slug=p_course AND status=p_expected AND status<>CASE WHEN p_next='active' AND completed_at IS NOT NULL THEN 'completed' ELSE p_next END RETURNING id INTO eid;
 IF eid IS NULL THEN RETURN false; END IF;
 INSERT INTO siliquanta.audit(actor,action,target) VALUES(p_actor,'enrollment.'||p_next,eid::text);
 RETURN true;
END $$;
COMMIT;