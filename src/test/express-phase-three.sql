-- Privileged test session only. The sentinel rolls back every fixture and role change.
DO $tests$
DECLARE actor uuid; stranger uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); foreign_org uuid:=gen_random_uuid(); aid uuid; foreign_aid uuid; ans jsonb; total numeric; maturity text; score integer; r text; t text; denied boolean; baseline jsonb; final_state jsonb;
BEGIN
 SELECT id INTO actor FROM public.profiles ORDER BY created_at LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Existing profile required'; END IF;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO baseline FROM pg_tables WHERE schemaname='public';
 BEGIN
  PERFORM set_config('request.jwt.claim.sub','',true);
  DELETE FROM public.user_roles WHERE user_id=actor;
  INSERT INTO public.user_roles(user_id,role) VALUES(actor,'super_admin'),(actor,'consultant');
  INSERT INTO public.organizations(id,name,created_by,consultant_id) VALUES(org,'Phase 3 rollback-only test',actor,actor),(foreign_org,'Phase 3 foreign rollback',actor,NULL);
  DELETE FROM public.organization_members WHERE organization_id=foreign_org;
  PERFORM public.quick_assert_version('universal-1.1');
  IF (SELECT md5(jsonb_agg(jsonb_build_array(criterion_code,question_mn,category_id) ORDER BY display_order)::text) FROM public.quick_scoring_criteria WHERE scoring_version='universal-1.1')<>'dfa2bb63847b5cc893ccb28c2b4e0615' THEN RAISE EXCEPTION 'Approved definitions changed'; END IF;
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  FOR score IN 0..4 LOOP
   SELECT jsonb_object_agg(criterion_code,score) INTO ans FROM public.quick_scoring_criteria WHERE scoring_version='universal-1.1';
   aid:=public.save_quick_assessment(jsonb_build_object('organization_id',org,'business_type','bakery','answers',ans,'action','complete'));
   SELECT total_score,maturity_level INTO total,maturity FROM public.quick_score_results WHERE assessment_id=aid;
   IF total<>score*25 OR maturity IS DISTINCT FROM (ARRAY['STARTER','BASIC','DEVELOPING','ESTABLISHED','ADVANCED'])[score+1] THEN RAISE EXCEPTION 'Uniform score % failed',score; END IF;
   IF EXISTS(SELECT 1 FROM public.quick_score_results s CROSS JOIN LATERAL jsonb_each(s.category_scores) c WHERE s.assessment_id=aid AND (c.value->>'percent')::numeric<>score*25) THEN RAISE EXCEPTION 'Uniform category failed'; END IF;
  END LOOP;
  aid:=public.save_quick_assessment(jsonb_build_object('organization_id',org,'business_type','restaurant','answers','{"Q01":0}'::jsonb,'current_question',9));
  foreign_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',foreign_org,'business_type','cafe'));
  PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q02":2}'::jsonb));
  IF (SELECT current_question FROM public.quick_assessments WHERE id=aid)<>9 OR (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>2 THEN RAISE EXCEPTION 'Draft persistence failed'; END IF;
  FOREACH total IN ARRAY ARRAY[-1::numeric,5,1.5] LOOP
   denied:=false; BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers',jsonb_build_object('Q01',total))); EXCEPTION WHEN raise_exception THEN denied:=true; END;
   IF NOT denied THEN RAISE EXCEPTION 'Invalid score accepted'; END IF;
  END LOOP;
  denied:=false; BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q31":4}'::jsonb)); EXCEPTION WHEN raise_exception THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Unknown criterion accepted'; END IF;
  denied:=false; BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q03":3}'::jsonb,'action','complete')); EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied OR (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>2 OR EXISTS(SELECT 1 FROM public.quick_score_results WHERE assessment_id=aid) THEN RAISE EXCEPTION 'Incomplete completion not atomic'; END IF;
  PERFORM set_config('request.jwt.claim.sub',stranger::text,true);
  IF EXISTS(SELECT 1 FROM public.quick_assessments WHERE id=aid) THEN RAISE EXCEPTION 'Stranger read authorized'; END IF;
  denied:=false; BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org)); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Stranger write authorized'; END IF;
  RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
  FOREACH r IN ARRAY ARRAY['business_owner','staff','consultant','super_admin'] LOOP
   DELETE FROM public.user_roles WHERE user_id=actor; INSERT INTO public.user_roles(user_id,role) VALUES(actor,r::public.app_role);
   UPDATE public.organization_members SET member_role=CASE WHEN r='staff' THEN 'staff' ELSE 'owner' END WHERE organization_id=org;
   PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
   IF NOT EXISTS(SELECT 1 FROM public.quick_assessments WHERE id=aid) THEN RAISE EXCEPTION 'Authorized % denied',r; END IF;
   PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q01":2}'::jsonb));
   IF r<>'super_admin' THEN
    IF EXISTS(SELECT 1 FROM public.quick_assessments WHERE id=foreign_aid) THEN RAISE EXCEPTION '% cross tenant read',r; END IF;
    denied:=false; BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',foreign_aid,'organization_id',foreign_org)); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION '% cross tenant write',r; END IF;
   END IF;
   FOREACH t IN ARRAY ARRAY['quick_assessments','quick_assessment_answers','quick_score_results','quick_scoring_categories','quick_scoring_criteria','quick_report_records'] LOOP
    IF has_table_privilege(current_user,'public.'||t,'INSERT') OR has_table_privilege(current_user,'public.'||t,'UPDATE') OR has_table_privilege(current_user,'public.'||t,'DELETE') THEN RAISE EXCEPTION 'Direct client writes granted'; END IF;
   END LOOP;
   denied:=false; BEGIN INSERT INTO public.quick_score_results(assessment_id,total_score,maturity_level,category_scores,calculation_version) VALUES(aid,100,'ADVANCED','{}','universal-1.1'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Direct score insertion allowed'; END IF;
   RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
  END LOOP;
  DELETE FROM public.user_roles WHERE user_id=actor; INSERT INTO public.user_roles(user_id,role) VALUES(actor,'staff'); UPDATE public.organization_members SET member_role='owner' WHERE organization_id=org;
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  IF EXISTS(SELECT 1 FROM public.quick_assessments WHERE id=aid) THEN RAISE EXCEPTION 'Staff without explicit membership allowed'; END IF;
  RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true); DELETE FROM public.user_roles WHERE user_id=actor; INSERT INTO public.user_roles(user_id,role) VALUES(actor,'business_owner'); UPDATE public.organization_members SET member_role='owner' WHERE organization_id=org;
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  SELECT jsonb_object_agg(q.criterion_code,CASE c.display_order WHEN 1 THEN 4 WHEN 2 THEN 3 WHEN 3 THEN 2 WHEN 4 THEN 1 WHEN 5 THEN 4 WHEN 6 THEN 0 WHEN 7 THEN 1 ELSE 3 END) INTO ans FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version='universal-1.1';
  FOREACH t IN ARRAY ARRAY['restaurant','cafe','fast_food','canteen','catering','mining_camp_catering','production','delivery','school_kindergarten','bakery','food_court','other'] LOOP
   aid:=public.save_quick_assessment(jsonb_build_object('organization_id',org,'business_type',t,'answers',ans,'action','complete','total_score',100,'category_scores','{}'::jsonb));
   SELECT total_score INTO total FROM public.quick_score_results WHERE assessment_id=aid; IF total<>57.5 THEN RAISE EXCEPTION 'Business type/tampering changed score'; END IF;
   IF EXISTS(SELECT 1 FROM public.quick_score_results s CROSS JOIN LATERAL jsonb_each(s.category_scores) x WHERE s.assessment_id=aid AND (x.value->>'percent')::numeric IS DISTINCT FROM CASE x.key WHEN 'legal_safety' THEN 100 WHEN 'product_service' THEN 75 WHEN 'operations_process' THEN 50 WHEN 'finance' THEN 25 WHEN 'sales_marketing' THEN 100 WHEN 'customer_experience' THEN 0 WHEN 'hr_culture' THEN 25 ELSE 75 END) THEN RAISE EXCEPTION 'Mixed category calculation failed'; END IF;
  END LOOP;
  denied:=false; BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q01":0}'::jsonb)); EXCEPTION WHEN raise_exception THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Completed edit allowed'; END IF;
  SELECT jsonb_object_agg(criterion_code,CASE WHEN criterion_code='Q25' THEN 1 ELSE 0 END) INTO ans FROM public.quick_scoring_criteria WHERE scoring_version='universal-1.1';
  aid:=public.save_quick_assessment(jsonb_build_object('organization_id',org,'business_type','other','answers',ans,'action','complete'));
  SELECT total_score INTO total FROM public.quick_score_results WHERE assessment_id=aid; IF abs(total-5::numeric/6)>0.000000000000000001 THEN RAISE EXCEPTION 'Intermediate rounding detected'; END IF;
  IF (SELECT jsonb_agg(public.quick_maturity_level(x) ORDER BY x) FROM unnest(ARRAY[0::numeric,20,20.0001,40,40.0001,60,60.0001,80,80.0001,100])x)<>'["STARTER","STARTER","BASIC","BASIC","DEVELOPING","DEVELOPING","ESTABLISHED","ESTABLISHED","ADVANCED","ADVANCED"]'::jsonb THEN RAISE EXCEPTION 'Maturity boundaries failed'; END IF;
  RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true); SET LOCAL ROLE authenticated;
  denied:=false; BEGIN PERFORM public.save_quick_assessment('{}'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Unauthenticated caller allowed'; END IF;
  RESET ROLE; SET LOCAL ROLE anon;
  denied:=false; BEGIN PERFORM public.save_quick_assessment('{}'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Anonymous caller allowed'; END IF;
  RESET ROLE; RAISE EXCEPTION 'Rollback Phase 3 fixtures' USING ERRCODE='P9905';
 EXCEPTION WHEN SQLSTATE 'P9905' THEN RESET ROLE;
 END;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO final_state FROM pg_tables WHERE schemaname='public';
 IF baseline IS DISTINCT FROM final_state THEN RAISE EXCEPTION 'Existing records changed'; END IF;
 RAISE NOTICE 'PHASE_THREE_TESTS_PASSED';
END $tests$;
-- End-to-end stored-score checks at each exact maturity boundary.
DO $test$
DECLARE actor uuid; org uuid:=gen_random_uuid(); aid uuid; boundary numeric; ans jsonb; s numeric; m text;
BEGIN
 SELECT id INTO actor FROM public.profiles ORDER BY created_at LIMIT 1;
 BEGIN
  PERFORM set_config('request.jwt.claim.sub','',true); DELETE FROM public.user_roles WHERE user_id=actor; INSERT INTO public.user_roles(user_id,role) VALUES(actor,'business_owner'); INSERT INTO public.organizations(id,name,created_by) VALUES(org,'Phase 3 exact boundaries rollback',actor);
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  FOREACH boundary IN ARRAY ARRAY[20::numeric,40,60,80] LOOP
   SELECT jsonb_object_agg(q.criterion_code,CASE boundary WHEN 20 THEN CASE c.category_code WHEN 'legal_safety' THEN 4 WHEN 'sales_marketing' THEN 2 ELSE 0 END WHEN 40 THEN CASE WHEN c.category_code IN('legal_safety','product_service','sales_marketing') THEN 4 ELSE 0 END WHEN 60 THEN CASE WHEN c.display_order<=4 THEN 4 ELSE 0 END ELSE CASE WHEN c.display_order<=6 THEN 4 ELSE 0 END END) INTO ans FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version='universal-1.1';
   aid:=public.save_quick_assessment(jsonb_build_object('organization_id',org,'business_type','other','answers',ans,'action','complete'));
   SELECT total_score,maturity_level INTO s,m FROM public.quick_score_results WHERE assessment_id=aid;
   IF s<>boundary OR m IS DISTINCT FROM (CASE boundary WHEN 20 THEN 'STARTER' WHEN 40 THEN 'BASIC' WHEN 60 THEN 'DEVELOPING' ELSE 'ESTABLISHED' END) THEN RAISE EXCEPTION 'Boundary % scoring failed: % %',boundary,s,m; END IF;
  END LOOP;
  RESET ROLE; RAISE EXCEPTION 'rollback boundary fixtures' USING ERRCODE='P9906';
 EXCEPTION WHEN SQLSTATE 'P9906' THEN RESET ROLE;
 END;
END $test$;