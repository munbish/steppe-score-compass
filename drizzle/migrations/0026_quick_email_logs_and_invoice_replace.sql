CREATE TABLE public.quick_email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.quick_assessments(id),
  order_id uuid REFERENCES public.orders(id),
  kind text NOT NULL CHECK (kind = 'quick_report'),
  idempotency_key text NOT NULL UNIQUE,
  email_masked text,
  status text NOT NULL CHECK (status IN ('QUEUED','SENT','FAILED')),
  provider_message_id text,
  failure_reason text,
  retry_count integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX quick_email_logs_assessment_idx ON public.quick_email_logs(assessment_id);
CREATE INDEX quick_email_logs_order_idx ON public.quick_email_logs(order_id);
GRANT SELECT ON public.quick_email_logs TO authenticated;
GRANT ALL ON public.quick_email_logs TO service_role;
ALTER TABLE public.quick_email_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Super admins read quick email logs" ON public.quick_email_logs
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'super_admin')));

CREATE FUNCTION public.replace_quick_expired_invoice(_payload jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.orders; p public.payments;
BEGIN
  SELECT * INTO o FROM public.orders
   WHERE id = (_payload->>'order_id')::uuid AND quick_assessment_id IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  SELECT * INTO p FROM public.payments WHERE order_id = o.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  IF upper(p.status) = 'PAID' OR upper(o.status) = 'PAID' THEN RAISE EXCEPTION 'Order already paid'; END IF;
  IF p.provider_reference IS DISTINCT FROM _payload->>'old_reference' THEN RAISE EXCEPTION 'Invoice mismatch'; END IF;
  IF coalesce(_payload->>'new_reference','') = '' THEN RAISE EXCEPTION 'New invoice required'; END IF;
  UPDATE public.payments SET
    provider_reference = _payload->>'new_reference',
    invoice_payload = _payload->'invoice_payload',
    expires_at = (_payload->>'expires_at')::timestamptz,
    provider_status = 'PENDING', status = 'PENDING', updated_at = now()
  WHERE id = p.id;
  RETURN p.id;
END $$;
REVOKE EXECUTE ON FUNCTION public.replace_quick_expired_invoice(jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_quick_expired_invoice(jsonb) TO service_role;