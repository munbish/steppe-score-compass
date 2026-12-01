CREATE OR REPLACE FUNCTION public.quick_public_rate_limit(_key text,_limit integer,_window_seconds integer) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE n integer;
BEGIN
 IF _key IS NULL OR length(_key)<16 OR _limit<1 OR _window_seconds<10 THEN RETURN false; END IF;
 INSERT INTO public.quick_public_rate_limits(key,window_start,request_count) VALUES(_key,now(),1)
 ON CONFLICT(key) DO UPDATE SET window_start=CASE WHEN public.quick_public_rate_limits.window_start+make_interval(secs=>_window_seconds)<=now() THEN now() ELSE public.quick_public_rate_limits.window_start END,request_count=CASE WHEN public.quick_public_rate_limits.window_start+make_interval(secs=>_window_seconds)<=now() THEN 1 ELSE public.quick_public_rate_limits.request_count+1 END RETURNING request_count INTO n;
 RETURN n<=_limit;
END $function$;
CREATE OR REPLACE FUNCTION public.create_quick_public_assessment(_token_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE aid uuid; weights jsonb;
BEGIN
 IF _token_hash IS NULL OR _token_hash!~'^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid resume token'; END IF;
 SELECT category_weights INTO weights FROM public.quick_product_settings WHERE id=true;
 IF weights IS NULL OR (SELECT sum((value::text)::numeric) FROM jsonb_each(weights)) IS DISTINCT FROM 100::numeric THEN RAISE EXCEPTION 'Quick Score weights are not configured'; END IF;
 INSERT INTO public.quick_assessments(user_id,organization_id,business_type,business_name,scoring_version,status,current_question,language,resume_token_hash,resume_expires_at,scoring_config) VALUES(NULL,NULL,'other','Шинэ бизнесийн үнэлгээ','quick-2.0','draft',1,'mn',_token_hash,now()+interval '30 days',weights) RETURNING id INTO aid;
 RETURN aid;
END $function$;
CREATE OR REPLACE FUNCTION public.save_quick_public_answer(_payload jsonb) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; q public.quick_scoring_criteria; aid uuid:=(_payload->>'id')::uuid; code text:=_payload->>'question_code'; score integer; option_code text; next_question integer;
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=aid AND scoring_version='quick-2.0' AND resume_token_hash=_payload->>'token_hash' AND resume_expires_at>now() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Assessment not found or resume link expired' USING ERRCODE='42501'; END IF;
 IF a.status IN('completed','cancelled') THEN RAISE EXCEPTION 'Finished assessment is immutable'; END IF;
 SELECT * INTO q FROM public.quick_scoring_criteria WHERE scoring_version='quick-2.0' AND criterion_code=code AND is_active;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown question'; END IF;
 next_question:=coalesce((_payload->>'current_question')::integer,a.current_question);
 IF next_question NOT BETWEEN 1 AND 15 THEN RAISE EXCEPTION 'Invalid question position'; END IF;
 IF code='Q01' THEN
  option_code:=_payload->>'answer_option';
  IF option_code NOT IN('restaurant_cafe','catering_canteen','food_production','fast_food_delivery','hotel_resort','other') THEN RAISE EXCEPTION 'Select a business type'; END IF;
  INSERT INTO public.quick_assessment_answers(assessment_id,criterion_id,scoring_version,answer_score,answer_option) VALUES(aid,q.id,'quick-2.0',0,option_code) ON CONFLICT(assessment_id,criterion_id) DO UPDATE SET answer_score=0,answer_option=excluded.answer_option,answered_at=now(),updated_at=now();
  UPDATE public.quick_assessments SET business_type=option_code,current_question=next_question,status='in_progress' WHERE id=aid;
 ELSE
  score:=(_payload->>'answer_score')::integer;
  IF score NOT BETWEEN 0 AND 3 THEN RAISE EXCEPTION 'Answer must be an integer from 0 to 3'; END IF;
  INSERT INTO public.quick_assessment_answers(assessment_id,criterion_id,scoring_version,answer_score,answer_option) VALUES(aid,q.id,'quick-2.0',score,NULL) ON CONFLICT(assessment_id,criterion_id) DO UPDATE SET answer_score=excluded.answer_score,answer_option=NULL,answered_at=now(),updated_at=now();
  UPDATE public.quick_assessments SET current_question=next_question,status='in_progress' WHERE id=aid;
 END IF;
 RETURN next_question;
END $function$;
CREATE OR REPLACE FUNCTION public.complete_quick_public_assessment(_payload jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; aid uuid:=(_payload->>'id')::uuid; oid uuid; raw numeric; total numeric; cats jsonb; price numeric;
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=aid AND scoring_version='quick-2.0' AND resume_token_hash=_payload->>'token_hash' AND resume_expires_at>now() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Assessment not found or resume link expired' USING ERRCODE='42501'; END IF;
 IF a.status='completed' THEN SELECT id INTO oid FROM public.orders WHERE quick_assessment_id=aid; RETURN oid; END IF;
 IF a.status<>'in_progress' OR length(trim(_payload->>'customer_name'))<2 OR length(trim(_payload->>'business_name'))<2 OR _payload->>'customer_email'!~*'^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR coalesce(_payload->>'privacy_accepted','false')::boolean IS NOT TRUE OR coalesce(_payload->>'report_accepted','false')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'Complete customer information and consent are required'; END IF;
 IF (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>15 OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria q LEFT JOIN public.quick_assessment_answers v ON v.criterion_id=q.id AND v.assessment_id=aid WHERE q.scoring_version='quick-2.0' AND q.criterion_code<>'Q01' AND (v.id IS NULL OR v.answer_score NOT BETWEEN 0 AND 3)) THEN RAISE EXCEPTION 'All 15 answers are required'; END IF;
 SELECT sum(v.answer_score) INTO raw FROM public.quick_assessment_answers v JOIN public.quick_scoring_criteria q ON q.id=v.criterion_id WHERE v.assessment_id=aid AND q.criterion_code<>'Q01';
 total:=round(raw/42*100);
 SELECT jsonb_object_agg(x.category_code,jsonb_build_object('percent',x.percent,'weight',x.weight,'weighted_score',x.percent*x.weight/100,'criteria_count',x.n,'raw_score',x.raw_score,'max_score',x.n*3,'question_codes',x.codes)) INTO cats
 FROM (SELECT c.category_code,coalesce((a.scoring_config->>c.category_code)::numeric,c.weight) weight,count(v.id) n,sum(v.answer_score) raw_score,round(sum(v.answer_score)::numeric/(count(v.id)*3)*100,2) percent,jsonb_agg(q.criterion_code ORDER BY q.display_order) codes FROM public.quick_scoring_categories c JOIN public.quick_scoring_criteria q ON q.category_id=c.id AND q.criterion_code<>'Q01' JOIN public.quick_assessment_answers v ON v.criterion_id=q.id AND v.assessment_id=aid WHERE c.scoring_version='quick-2.0' GROUP BY c.id) x;
 INSERT INTO public.quick_score_results(assessment_id,total_score,maturity_level,category_scores,calculation_version) VALUES(aid,total,public.quick_maturity_level(total),cats,'quick-2.0');
 UPDATE public.quick_assessments SET customer_name=trim(_payload->>'customer_name'),business_name=trim(_payload->>'business_name'),customer_email=lower(trim(_payload->>'customer_email')),customer_phone=nullif(trim(_payload->>'customer_phone'),''),privacy_consent_at=now(),report_consent_at=now(),status='completed',completed_at=now(),current_question=15,payment_status='PENDING' WHERE id=aid;
 SELECT s.price INTO price FROM public.quick_product_settings s WHERE s.id=true;
 INSERT INTO public.orders(organization_id,quick_assessment_id,service,amount,currency,status) VALUES(NULL,aid,'FOOD BIZ SCORE Quick Assessment Report',price,'MNT','PENDING') RETURNING id INTO oid;
 RETURN oid;
END $function$;
REVOKE ALL ON FUNCTION public.quick_public_rate_limit(text,integer,integer),public.create_quick_public_assessment(text),public.save_quick_public_answer(jsonb),public.complete_quick_public_assessment(jsonb) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.quick_public_rate_limit(text,integer,integer),public.create_quick_public_assessment(text),public.save_quick_public_answer(jsonb),public.complete_quick_public_assessment(jsonb) TO service_role;