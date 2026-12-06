ALTER TABLE public.quick_assessments ADD COLUMN report_email_verified_at timestamptz, ADD COLUMN report_email_token_hash text, ADD COLUMN report_email_token_expires_at timestamptz;
ALTER TABLE public.quick_report_records ADD COLUMN email_status text NOT NULL DEFAULT 'NOT_QUEUED' CHECK (email_status IN ('NOT_QUEUED','SENDING','SENT','FAILED','RETRY_PENDING','SUPPRESSED','BOUNCED')), ADD COLUMN email_sent_at timestamptz, ADD COLUMN email_provider_message_id text, ADD COLUMN email_last_error text, ADD COLUMN email_attempts integer NOT NULL DEFAULT 0, ADD COLUMN email_resend_count integer NOT NULL DEFAULT 0, ADD COLUMN email_resend_window_at timestamptz, ADD COLUMN email_lease_expires_at timestamptz;
CREATE FUNCTION public.claim_quick_report_email(_assessment_id uuid, _resend boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.quick_assessments; r public.quick_report_records; now_at timestamptz:=now();
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=_assessment_id AND scoring_version IN ('quick-2.0','quick-2.1') FOR UPDATE;
 IF NOT FOUND OR a.status<>'completed' OR a.payment_status<>'PAID' OR a.report_consent_at IS NULL OR a.report_email_verified_at IS NULL OR a.customer_email IS NULL THEN RAISE EXCEPTION 'Paid assessment and verified original recipient required'; END IF;
 SELECT * INTO r FROM public.quick_report_records WHERE assessment_id=a.id AND report_version=a.scoring_version FOR UPDATE;
 IF NOT FOUND OR r.report_status<>'generated' OR r.report_storage_path IS NULL THEN RAISE EXCEPTION 'Generated private report required'; END IF;
 IF r.email_status IN ('SUPPRESSED','BOUNCED') THEN RETURN NULL; END IF;
 IF r.email_status='SENDING' AND r.email_lease_expires_at>now_at THEN RETURN NULL; END IF;
 IF NOT _resend AND r.email_status='SENT' THEN RETURN NULL; END IF;
 IF _resend THEN
  IF r.email_resend_window_at IS NULL OR r.email_resend_window_at <= now_at-interval '24 hours' THEN r.email_resend_count:=0; r.email_resend_window_at:=now_at; END IF;
  IF r.email_resend_count>=3 THEN RAISE EXCEPTION 'Maximum 3 resend requests per assessment within 24 hours'; END IF;
  r.email_resend_count:=r.email_resend_count+1;
 END IF;
 UPDATE public.quick_report_records SET email_status='SENDING',email_attempts=email_attempts+1,email_resend_count=r.email_resend_count,email_resend_window_at=r.email_resend_window_at,email_lease_expires_at=now_at+interval '15 minutes',email_last_error=NULL WHERE id=r.id;
 RETURN jsonb_build_object('recipient',a.customer_email,'version',r.report_version,'path',r.report_storage_path,'resend_count',r.email_resend_count,'report_id',r.id);
END $$;
REVOKE ALL ON FUNCTION public.claim_quick_report_email(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_quick_report_email(uuid,boolean) TO service_role;
COMMENT ON COLUMN public.quick_assessments.report_email_verified_at IS 'Proof of ownership of the original customer_email; does not replace original contact data.';