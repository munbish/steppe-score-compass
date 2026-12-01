CREATE OR REPLACE FUNCTION public.get_quick_public_assessment(_id uuid,_token_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; result jsonb; answers jsonb; payment jsonb; report jsonb;
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=_id AND scoring_version='quick-2.0' AND resume_token_hash=_token_hash AND resume_expires_at>now();
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('question_code',q.criterion_code,'answer_score',v.answer_score,'answer_option',v.answer_option) ORDER BY q.display_order),'[]'::jsonb) INTO answers FROM public.quick_assessment_answers v JOIN public.quick_scoring_criteria q ON q.id=v.criterion_id WHERE v.assessment_id=a.id;
 SELECT jsonb_build_object('total_score',r.total_score,'maturity_level',r.maturity_level,'category_scores',r.category_scores,'calculated_at',r.calculated_at) INTO result FROM public.quick_score_results r WHERE r.assessment_id=a.id;
 SELECT jsonb_build_object('order_id',o.id,'order_status',o.status,'amount',o.amount,'currency',o.currency,'payment_id',p.id,'payment_status',p.status,'provider',p.provider,'provider_status',p.provider_status,'provider_reference',p.provider_reference,'invoice_payload',p.invoice_payload,'expires_at',p.expires_at) INTO payment FROM public.orders o LEFT JOIN public.payments p ON p.order_id=o.id WHERE o.quick_assessment_id=a.id;
 SELECT jsonb_build_object('status',r.report_status,'generated_at',r.generated_at,'attempts',r.generation_attempts) INTO report FROM public.quick_report_records r WHERE r.assessment_id=a.id AND r.report_version='quick-2.0';
 RETURN jsonb_build_object('id',a.id,'status',a.status,'current_question',a.current_question,'business_type',a.business_type,'business_name',a.business_name,'customer_name',a.customer_name,'customer_email',a.customer_email,'customer_phone',a.customer_phone,'language',a.language,'payment_status',a.payment_status,'resume_expires_at',a.resume_expires_at,'completed_at',a.completed_at,'answers',answers,'result',result,'payment',payment,'report',report);
END $function$;
CREATE OR REPLACE FUNCTION public.record_quick_payment_verification(_payload jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE o public.orders; p public.payments; aid uuid; next_status text;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=(_payload->>'order_id')::uuid AND quick_assessment_id IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Quick order not found'; END IF;
 SELECT * INTO p FROM public.payments WHERE order_id=o.id FOR UPDATE;
 IF NOT FOUND OR p.provider_reference IS DISTINCT FROM _payload->>'provider_reference' THEN RAISE EXCEPTION 'Payment invoice mismatch'; END IF;
 aid:=o.quick_assessment_id;
 IF o.status='PAID' THEN RETURN aid; END IF;
 IF coalesce((_payload->>'verified')::boolean,false) THEN
  IF _payload->>'provider_status'<>'PAID' THEN RAISE EXCEPTION 'Provider has not confirmed payment'; END IF;
  UPDATE public.payments SET status='PAID',provider_status='PAID',paid_at=now(),updated_at=now() WHERE id=p.id;
  UPDATE public.orders SET status='PAID' WHERE id=o.id;
  UPDATE public.quick_assessments SET payment_status='PAID' WHERE id=aid;
  INSERT INTO public.quick_report_records(assessment_id,user_id,report_version,report_status) VALUES(aid,NULL,'quick-2.0','pending') ON CONFLICT(assessment_id,report_version) DO NOTHING;
  INSERT INTO public.audit_logs(actor_id,action,entity,entity_id,details) VALUES(NULL,'quick_payment_verified','orders',o.id::text,jsonb_build_object('provider',p.provider,'amount',o.amount));
 ELSE
  next_status:=coalesce(_payload->>'provider_status','PENDING');
  IF next_status NOT IN('PENDING','FAILED','EXPIRED','CANCELLED','REFUNDED') THEN RAISE EXCEPTION 'Invalid provider status'; END IF;
  UPDATE public.payments SET status=next_status,provider_status=next_status,updated_at=now() WHERE id=p.id;
  UPDATE public.orders SET status=next_status WHERE id=o.id;
  UPDATE public.quick_assessments SET payment_status=next_status WHERE id=aid;
 END IF;
 RETURN aid;
END $function$;
CREATE OR REPLACE FUNCTION public.claim_quick_report(_assessment_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE claimed boolean;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.quick_assessments WHERE id=_assessment_id AND scoring_version='quick-2.0' AND status='completed' AND payment_status='PAID') THEN RAISE EXCEPTION 'Verified payment required'; END IF;
 UPDATE public.quick_report_records SET report_status='generating',generation_attempts=generation_attempts+1,last_error=NULL WHERE assessment_id=_assessment_id AND report_version='quick-2.0' AND report_status IN('pending','failed') RETURNING true INTO claimed;
 RETURN coalesce(claimed,false);
END $function$;
CREATE OR REPLACE FUNCTION public.quick_admin_metrics() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE uid uuid:=auth.uid();
BEGIN
 IF uid IS NULL OR NOT public.has_role(uid,'super_admin') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN (SELECT jsonb_build_object('total',count(*),'completed',count(*) FILTER(WHERE status='completed'),'paid',count(*) FILTER(WHERE payment_status='PAID'),'pending_payments',count(*) FILTER(WHERE payment_status='PENDING' AND status='completed'),'reports_generated',count(*) FILTER(WHERE EXISTS(SELECT 1 FROM public.quick_report_records r WHERE r.assessment_id=a.id AND r.report_status='generated')),'revenue',(SELECT coalesce(sum(o.amount),0) FROM public.orders o WHERE o.status='PAID' AND o.quick_assessment_id IN(SELECT id FROM public.quick_assessments WHERE scoring_version='quick-2.0')),'average_score',(SELECT coalesce(round(avg(r.total_score),1),0) FROM public.quick_score_results r WHERE r.assessment_id IN(SELECT id FROM public.quick_assessments WHERE scoring_version='quick-2.0')),'completion_rate',CASE WHEN count(*)=0 THEN 0 ELSE round(count(*) FILTER(WHERE status='completed')::numeric/count(*)*100,1) END) FROM public.quick_assessments a WHERE a.scoring_version='quick-2.0');
END $function$;
REVOKE ALL ON FUNCTION public.get_quick_public_assessment(uuid,text),public.record_quick_payment_verification(jsonb),public.claim_quick_report(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_quick_public_assessment(uuid,text),public.record_quick_payment_verification(jsonb),public.claim_quick_report(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.quick_admin_metrics() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.quick_admin_metrics() TO authenticated,service_role;