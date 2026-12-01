ALTER TABLE public.quick_assessments
  ADD COLUMN verified_phone text,
  ADD COLUMN phone_verified_at timestamptz;

ALTER TABLE public.orders
  ADD COLUMN phone text,
  ADD COLUMN ebarimt_ddtd text,
  ADD COLUMN ebarimt_status text,
  ADD COLUMN ebarimt_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN ebarimt_next_attempt_at timestamptz,
  ADD COLUMN ebarimt_customer_reg_no text,
  ADD COLUMN ebarimt_consumer_no text,
  ADD COLUMN ebarimt_receipt_delivered boolean NOT NULL DEFAULT false;

ALTER TABLE public.orders ADD CONSTRAINT orders_ebarimt_buyer_format CHECK (
  (ebarimt_customer_reg_no IS NULL OR ebarimt_customer_reg_no ~ '^[0-9]{7}$')
  AND (ebarimt_consumer_no IS NULL OR ebarimt_consumer_no ~ '^[0-9]{8}$')
  AND NOT (ebarimt_customer_reg_no IS NOT NULL AND ebarimt_consumer_no IS NOT NULL)
);
CREATE UNIQUE INDEX orders_ebarimt_ddtd_key ON public.orders (ebarimt_ddtd) WHERE ebarimt_ddtd IS NOT NULL;

CREATE OR REPLACE FUNCTION public.get_quick_public_assessment(_id uuid, _token_hash text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE a public.quick_assessments; result jsonb; answers jsonb; payment jsonb; report jsonb;
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=_id AND scoring_version IN ('quick-2.0','quick-2.1') AND resume_token_hash=_token_hash AND resume_expires_at>now();
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('question_code',q.criterion_code,'answer_score',v.answer_score,'answer_option',v.answer_option) ORDER BY q.display_order),'[]'::jsonb) INTO answers FROM public.quick_assessment_answers v JOIN public.quick_scoring_criteria q ON q.id=v.criterion_id WHERE v.assessment_id=a.id;
 SELECT jsonb_build_object('total_score',r.total_score,'maturity_level',r.maturity_level,'category_scores',r.category_scores,'calculated_at',r.calculated_at) INTO result FROM public.quick_score_results r WHERE r.assessment_id=a.id;
 SELECT jsonb_build_object('order_id',o.id,'order_status',o.status,'amount',o.amount,'currency',o.currency,'payment_id',p.id,'payment_status',p.status,'provider',p.provider,'provider_status',p.provider_status,'provider_reference',p.provider_reference,'invoice_payload',p.invoice_payload,'expires_at',p.expires_at,'ebarimt_ddtd',o.ebarimt_ddtd,'ebarimt_status',o.ebarimt_status,'ebarimt_customer_reg_no',o.ebarimt_customer_reg_no,'ebarimt_consumer_no',o.ebarimt_consumer_no) INTO payment FROM public.orders o LEFT JOIN public.payments p ON p.order_id=o.id WHERE o.quick_assessment_id=a.id;
 SELECT jsonb_build_object('status',r.report_status,'generated_at',r.generated_at,'attempts',r.generation_attempts) INTO report FROM public.quick_report_records r WHERE r.assessment_id=a.id AND r.report_version=a.scoring_version;
 RETURN jsonb_build_object('id',a.id,'scoring_version',a.scoring_version,'status',a.status,'current_question',a.current_question,'business_type',a.business_type,'business_name',a.business_name,'customer_name',a.customer_name,'customer_email',a.customer_email,'customer_phone',a.customer_phone,'verified_phone',a.verified_phone,'phone_verified_at',a.phone_verified_at,'language',a.language,'payment_status',a.payment_status,'resume_expires_at',a.resume_expires_at,'completed_at',a.completed_at,'answers',answers,'result',result,'payment',payment,'report',report);
END $function$;