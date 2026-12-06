CREATE TABLE public.quick_report_recovery_controls (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 lease_token uuid,
 lease_expires_at timestamptz,
 paused_reason text,
 next_run_at timestamptz,
 last_outcome text,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.quick_report_recovery_controls TO service_role;
REVOKE ALL ON public.quick_report_recovery_controls FROM anon, authenticated;
ALTER TABLE public.quick_report_recovery_controls ENABLE ROW LEVEL SECURITY;
INSERT INTO public.quick_report_recovery_controls (id) VALUES (true);
CREATE FUNCTION public.acquire_quick_report_recovery(_token uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE acquired boolean;
BEGIN
 UPDATE public.quick_report_recovery_controls SET lease_token = _token, lease_expires_at = now() + interval '15 minutes', updated_at = now()
 WHERE id = true AND paused_reason IS NULL AND (next_run_at IS NULL OR next_run_at <= now()) AND (lease_expires_at IS NULL OR lease_expires_at <= now()) RETURNING true INTO acquired;
 RETURN coalesce(acquired, false);
END; $$;
REVOKE ALL ON FUNCTION public.acquire_quick_report_recovery(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_quick_report_recovery(uuid) TO service_role;