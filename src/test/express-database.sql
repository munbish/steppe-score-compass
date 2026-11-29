-- Privileged test session only. Synthetic definitions and all fixtures roll back.
-- No auth.users changes, new permanent accounts, or production question seeds.
DO $tests$
DECLARE
 actor uuid; own_org uuid:=gen_random_uuid(); other_org uuid:=gen_random_uuid();
 aid uuid; other_aid uuid; mixed_aid uuid; fractional_aid uuid; cancelled_aid uuid;
 v text:='universal-rollback-test-1.1'; code text; criterion uuid; other_criterion uuid;
 r text; t text; cmd text; n integer; s numeric; denied boolean; answers jsonb; business text; type_aid uuid;
 business_types text[]:=ARRAY['restaurant','cafe','fast_food','canteen','catering','mining_camp_catering','production','delivery','school_kindergarten','bakery','food_court','other'];
 baseline jsonb; final_state jsonb; results jsonb:='{}'; levels jsonb;
BEGIN
 SELECT id INTO actor FROM public.profiles ORDER BY created_at LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'An existing authenticated profile is required'; END IF;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text)
 INTO baseline FROM pg_tables WHERE schemaname='public';
 BEGIN
  PERFORM set_config('request.jwt.claim.sub','',true);
  DELETE FROM public.user_roles WHERE user_id=actor;
  INSERT INTO public.user_roles(user_id,role) VALUES(actor,'super_admin'),(actor,'consultant');
  INSERT INTO public.organizations(id,name,created_by,consultant_id)
  VALUES(own_org,'Express rollback owner organization',actor,actor),(other_org,'Express rollback isolated organization',actor,NULL);
  DELETE FROM public.organization_members WHERE organization_id=other_org;

  SELECT count(*) INTO n FROM public.quick_scoring_categories WHERE scoring_version='universal-1.1';
  IF n<>8 THEN RAISE EXCEPTION 'Expected exactly eight production categories, got %',n; END IF;
  results:=results||jsonb_build_object('category_count',n);
  SELECT sum(weight) INTO s FROM public.quick_scoring_categories WHERE scoring_version='universal-1.1';
  IF s<>100 THEN RAISE EXCEPTION 'Expected category weights total 100'; END IF;
  results:=results||jsonb_build_object('weight_total',s);
  SELECT jsonb_agg(jsonb_build_array(category_code,weight,expected_criteria) ORDER BY display_order) INTO answers FROM public.quick_scoring_categories WHERE scoring_version='universal-1.1';
  IF answers<>'[["legal_safety",15,4],["product_service",15,4],["operations_process",15,4],["finance",15,4],["sales_marketing",10,4],["customer_experience",10,4],["hr_culture",10,3],["management_growth",10,3]]'::jsonb THEN RAISE EXCEPTION 'Category mapping differs from approved weights/counts'; END IF;
  results:=results||jsonb_build_object('category_distribution',answers);
  SELECT count(*) INTO n FROM public.quick_scoring_criteria WHERE scoring_version='universal-1.1';
  results:=results||jsonb_build_object('approved_production_criteria',n);
  IF n=0 THEN
   PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
   denied:=false;
   BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'business_type','restaurant')); EXCEPTION WHEN raise_exception THEN denied:=true; END;
   IF NOT denied THEN RAISE EXCEPTION 'Unseeded production methodology accepted an assessment'; END IF;
   RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
  END IF;
  results:=results||jsonb_build_object('unready_methodology_blocked',true);

  INSERT INTO public.quick_scoring_categories(scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order)
  SELECT v,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order FROM public.quick_scoring_categories WHERE scoring_version='universal-1.1';
  INSERT INTO public.quick_scoring_criteria(scoring_version,criterion_code,category_id,question_mn,explanation_mn,scoring_guidance,display_order)
  SELECT v,'Q'||lpad((row_number() OVER(ORDER BY c.display_order,i))::text,2,'0'),c.id,'Rollback-only test question '||c.category_code||'-'||i,'Synthetic test fixture; never retained as an approved criterion.',
   '{"0":"Огт хэрэгжүүлдэггүй","1":"Эхлэл шат","2":"Хөгжиж байгаа","3":"Тогтсон системтэй","4":"Маш сайн"}'::jsonb,
   row_number() OVER(ORDER BY c.display_order,i)::integer
  FROM public.quick_scoring_categories c CROSS JOIN LATERAL generate_series(1,c.expected_criteria) i WHERE c.scoring_version=v;
  PERFORM public.quick_assert_version(v);
  SELECT count(*) INTO n FROM public.quick_scoring_criteria WHERE scoring_version=v;
  IF n<>30 THEN RAISE EXCEPTION 'Expected 30 test criteria'; END IF;
  results:=results||jsonb_build_object('fixture_criteria_count',n);
  SELECT criterion_code,id INTO code,criterion FROM public.quick_scoring_criteria WHERE scoring_version=v ORDER BY display_order LIMIT 1;
  SELECT id INTO other_criterion FROM public.quick_scoring_criteria WHERE scoring_version=v AND id<>criterion LIMIT 1;

  -- Super Admin creates both organizations' assessment records.
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  aid:=public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'business_type','restaurant'));
  other_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',other_org,'scoring_version',v,'business_type','restaurant'));
  denied:=false; BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'user_id',actor)); EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Caller-supplied user identity accepted'; END IF;
  results:=results||jsonb_build_object('creator_forgery_denied',true);
  FOREACH s IN ARRAY ARRAY[-1::numeric,5::numeric,0.5::numeric] LOOP
   denied:=false;
   BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',own_org,'scoring_version',v,'answers',jsonb_build_object(code,s))); EXCEPTION WHEN raise_exception THEN denied:=true; END;
   IF NOT denied THEN RAISE EXCEPTION 'Invalid answer % accepted',s; END IF;
  END LOOP;
  PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',own_org,'scoring_version',v,'answers',jsonb_build_object(code,0)));
  SELECT answer_score INTO n FROM public.quick_assessment_answers WHERE assessment_id=aid AND criterion_id=criterion;
  IF n<>0 THEN RAISE EXCEPTION 'Actual zero answer lost'; END IF;
  PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',own_org,'scoring_version',v,'answers',jsonb_build_object(code,4)));
  SELECT answer_score INTO n FROM public.quick_assessment_answers WHERE assessment_id=aid AND criterion_id=criterion;
  IF n<>4 THEN RAISE EXCEPTION 'Maximum answer not saved'; END IF;
  results:=results||jsonb_build_object('score_bounds',ARRAY[0,4]::integer[]);
  denied:=false;
  BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',own_org,'scoring_version',v,'action','complete')); EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Incomplete assessment completed'; END IF;
  results:=results||jsonb_build_object('missing_answers_rejected',true);
  RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
  denied:=false;
  BEGIN INSERT INTO public.quick_assessment_answers(assessment_id,criterion_id,scoring_version,answer_score) VALUES(aid,criterion,v,4); EXCEPTION WHEN unique_violation THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Duplicate answer accepted'; END IF;
  results:=results||jsonb_build_object('duplicates_denied',true);
  denied:=false;
  BEGIN UPDATE public.quick_assessment_answers SET criterion_id=other_criterion WHERE assessment_id=aid AND criterion_id=criterion; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Answer criterion identity could be changed'; END IF;

  INSERT INTO public.quick_scoring_categories(scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order)
  SELECT 'express-version-mismatch-test',category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order FROM public.quick_scoring_categories WHERE scoring_version=v AND display_order=1;
  INSERT INTO public.quick_scoring_criteria(scoring_version,criterion_code,category_id,question_mn,explanation_mn,scoring_guidance,display_order)
  SELECT c.scoring_version,'foreign-version',c.id,'Rollback-only version mismatch question','Test','{"0":"0","1":"1","2":"2","3":"3","4":"4"}',1 FROM public.quick_scoring_categories c WHERE c.scoring_version='express-version-mismatch-test';
  denied:=false;
  BEGIN INSERT INTO public.quick_assessment_answers(assessment_id,criterion_id,scoring_version,answer_score)
   SELECT aid,id,v,4 FROM public.quick_scoring_criteria WHERE criterion_code='foreign-version' AND scoring_version='express-version-mismatch-test';
   EXCEPTION WHEN foreign_key_violation THEN denied:=true;
  END;
  IF NOT denied THEN RAISE EXCEPTION 'Cross-version criterion accepted'; END IF;
  results:=results||jsonb_build_object('version_mismatch_denied',true);

  FOREACH r IN ARRAY ARRAY['business_owner','staff','consultant','super_admin'] LOOP
   DELETE FROM public.user_roles WHERE user_id=actor;
   INSERT INTO public.user_roles(user_id,role) VALUES(actor,r::public.app_role);
   UPDATE public.organization_members SET member_role=CASE WHEN r='staff' THEN 'staff' ELSE 'owner' END WHERE organization_id=own_org AND user_id=actor;
   PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
   SELECT count(*) INTO n FROM public.quick_assessments WHERE id=aid;
   IF n<>1 THEN RAISE EXCEPTION '% denied own authorized record',r; END IF;
   SELECT count(*) INTO n FROM public.quick_assessments WHERE id=other_aid;
   IF n<>(CASE WHEN r='super_admin' THEN 1 ELSE 0 END) THEN RAISE EXCEPTION '% cross-organization read violation',r; END IF;
   PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',own_org,'scoring_version',v,'answers',jsonb_build_object(code,2)));
   IF r<>'super_admin' THEN
    denied:=false;
    BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',other_aid,'organization_id',other_org,'scoring_version',v,'answers',jsonb_build_object(code,4))); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION '% cross-organization write violation',r; END IF;
   END IF;
   denied:=false;
   BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'business_type','restaurant')); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
   IF denied IS DISTINCT FROM (r IN('staff','consultant')) THEN RAISE EXCEPTION '% creation rule violation',r; END IF;
   FOREACH t IN ARRAY ARRAY['quick_scoring_categories','quick_scoring_criteria','quick_assessments','quick_assessment_answers','quick_score_results','quick_report_records'] LOOP
    FOREACH cmd IN ARRAY ARRAY['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
     IF has_table_privilege(current_user,'public.'||t,cmd) THEN RAISE EXCEPTION '% retains direct % on %',r,cmd,t; END IF;
    END LOOP;
   END LOOP;
   denied:=false; BEGIN INSERT INTO public.quick_score_results(assessment_id,total_score,maturity_level,category_scores,calculation_version) VALUES(aid,100,'ADVANCED','{}',v); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
   IF NOT denied THEN RAISE EXCEPTION '% can forge score results',r; END IF;
   results:=results||jsonb_build_object(r||'_authorized',true);
   RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
   IF r='staff' THEN
    UPDATE public.organization_members SET member_role='owner' WHERE organization_id=own_org AND user_id=actor;
    PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
    SELECT count(*) INTO n FROM public.quick_assessments WHERE id=aid;
    IF n<>0 THEN RAISE EXCEPTION 'Staff membership was not explicit'; END IF;
    RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
    results:=results||jsonb_build_object('staff_explicit_membership',true);
   END IF;
  END LOOP;
  results:=results||jsonb_build_object('client_writes_denied',true,'cross_org_isolated',true);
  DELETE FROM public.user_roles WHERE user_id=actor;
  INSERT INTO public.user_roles(user_id,role) VALUES(actor,'business_owner');
  UPDATE public.organization_members SET member_role='owner' WHERE organization_id=own_org AND user_id=actor;
  SELECT jsonb_object_agg(criterion_code,4) INTO answers FROM public.quick_scoring_criteria WHERE scoring_version=v;
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',own_org,'scoring_version',v,'answers',answers,'action','complete','current_question',30));
  SELECT total_score INTO s FROM public.quick_score_results WHERE assessment_id=aid;
  IF s<>100 THEN RAISE EXCEPTION 'All fours did not score 100'; END IF;
  results:=results||jsonb_build_object('all_fours_score',s);
  SELECT count(*) INTO n FROM public.quick_report_records WHERE assessment_id=aid AND report_status='locked' AND report_storage_path IS NULL AND generated_at IS NULL;
  IF n<>1 THEN RAISE EXCEPTION 'Paid report was exposed'; END IF;
  results:=results||jsonb_build_object('reports_locked',true);
  denied:=false;
  BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',own_org,'scoring_version',v,'answers',jsonb_build_object(code,0))); EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Owner modified completed assessment'; END IF;
  SELECT jsonb_object_agg(q.criterion_code,CASE c.display_order WHEN 1 THEN 4 WHEN 2 THEN 3 WHEN 3 THEN 2 WHEN 4 THEN 1 WHEN 5 THEN 4 WHEN 6 THEN 0 WHEN 7 THEN 1 ELSE 3 END) INTO answers FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version=v;
  mixed_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'business_type','restaurant','answers',answers,'action','complete'));
  SELECT total_score INTO s FROM public.quick_score_results WHERE assessment_id=mixed_aid;
  IF s<>57.5 THEN RAISE EXCEPTION 'Weighted score expected 57.5, got %',s; END IF;
  results:=results||jsonb_build_object('mixed_weighted_score',s);
  FOREACH business IN ARRAY business_types LOOP
   type_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'business_type',business,'answers',answers,'action','complete'));
   SELECT total_score INTO s FROM public.quick_score_results WHERE assessment_id=type_aid;
   IF s<>57.5 OR (SELECT category_scores FROM public.quick_score_results WHERE assessment_id=type_aid) IS DISTINCT FROM (SELECT category_scores FROM public.quick_score_results WHERE assessment_id=mixed_aid) THEN RAISE EXCEPTION 'Business type % changed universal scoring',business; END IF;
  END LOOP;
  results:=results||jsonb_build_object('business_types',business_types,'business_type_independent_score',57.5);
  SELECT jsonb_object_agg(criterion_code,CASE WHEN criterion_code='Q25' THEN 1 ELSE 0 END) INTO answers FROM public.quick_scoring_criteria WHERE scoring_version=v;
  fractional_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'business_type','restaurant','answers',answers,'action','complete'));
  SELECT total_score INTO s FROM public.quick_score_results WHERE assessment_id=fractional_aid;
  IF abs(s-5::numeric/6)>0.000000000000000001 THEN RAISE EXCEPTION 'Calculation was rounded prematurely: %',s; END IF;
  results:=results||jsonb_build_object('fractional_score',s);
  SELECT jsonb_object_agg(criterion_code,0) INTO answers FROM public.quick_scoring_criteria WHERE scoring_version=v;
  mixed_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'business_type','restaurant','answers',answers,'action','complete'));
  SELECT total_score INTO s FROM public.quick_score_results WHERE assessment_id=mixed_aid;
  IF s<>0 THEN RAISE EXCEPTION 'All zeros did not score zero'; END IF;
  results:=results||jsonb_build_object('all_zeros_score',s);
  cancelled_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',own_org,'scoring_version',v,'business_type','restaurant','action','cancel'));
  denied:=false;
  BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',cancelled_aid,'organization_id',own_org,'scoring_version',v)); EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Cancelled assessment reopened'; END IF;
  results:=results||jsonb_build_object('cancelled_immutable',true);
  RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);

  -- Exercise triggers even with privileged table access, not just missing grants.
  denied:=false; BEGIN UPDATE public.quick_assessments SET status='draft',completed_at=NULL WHERE id=aid; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Completed assessment reopened through ordinary write'; END IF;
  denied:=false; BEGIN UPDATE public.quick_assessment_answers SET answer_score=0 WHERE assessment_id=aid; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Completed answers changed'; END IF;
  denied:=false; BEGIN DELETE FROM public.quick_assessment_answers WHERE assessment_id=aid; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Completed answers deleted'; END IF;
  denied:=false; BEGIN UPDATE public.quick_score_results SET total_score=0,maturity_level='STARTER' WHERE assessment_id=aid; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Completed result changed'; END IF;
  results:=results||jsonb_build_object('completed_immutable',true);
  denied:=false; BEGIN UPDATE public.quick_assessments SET user_id=gen_random_uuid() WHERE id=other_aid; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Assessment identity changed'; END IF;
  results:=results||jsonb_build_object('identity_immutable',true);
  denied:=false; BEGIN UPDATE public.quick_scoring_categories SET weight=14 WHERE scoring_version=v AND display_order=1; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Sealed scoring configuration changed'; END IF;
  denied:=false; BEGIN UPDATE public.quick_scoring_criteria SET question_mn='Changed' WHERE scoring_version=v; EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Sealed criterion changed'; END IF;
  INSERT INTO public.quick_scoring_categories(scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order)
  SELECT scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order FROM public.quick_scoring_categories WHERE scoring_version=v ON CONFLICT(scoring_version,category_code) DO NOTHING;
  INSERT INTO public.quick_scoring_criteria(scoring_version,criterion_code,category_id,question_mn,explanation_mn,scoring_guidance,display_order)
  SELECT scoring_version,criterion_code,category_id,question_mn,explanation_mn,scoring_guidance,display_order FROM public.quick_scoring_criteria WHERE scoring_version=v ON CONFLICT(scoring_version,criterion_code) DO NOTHING;
  results:=results||jsonb_build_object('definitions_immutable_idempotent',true);
  denied:=false; BEGIN INSERT INTO public.quick_report_records(assessment_id,user_id,report_version,report_status,report_storage_path) VALUES(other_aid,actor,v,'generated','private/forged.pdf'); EXCEPTION WHEN check_violation THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Report generation/storage path allowed in Phase 2'; END IF;

  -- Anonymous callers have no table grants or RPC execution.
  SET LOCAL ROLE anon;
  FOREACH t IN ARRAY ARRAY['quick_scoring_categories','quick_scoring_criteria','quick_assessments','quick_assessment_answers','quick_score_results','quick_report_records'] LOOP
   IF has_table_privilege(current_user,'public.'||t,'SELECT') OR has_table_privilege(current_user,'public.'||t,'INSERT') THEN RAISE EXCEPTION 'Anonymous access to %',t; END IF;
  END LOOP;
  denied:=false; BEGIN PERFORM public.save_quick_assessment('{}'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Anonymous RPC access'; END IF;
  RESET ROLE;
  results:=results||jsonb_build_object('anonymous_denied',true);
  SELECT jsonb_agg(public.quick_maturity_level(x) ORDER BY x) INTO levels FROM unnest(ARRAY[0::numeric,20,20.0001,40,40.0001,60,60.0001,80,80.0001,100]) x;
  IF levels<>'["STARTER","STARTER","BASIC","BASIC","DEVELOPING","DEVELOPING","ESTABLISHED","ESTABLISHED","ADVANCED","ADVANCED"]'::jsonb THEN RAISE EXCEPTION 'Maturity boundary mismatch'; END IF;
  results:=results||jsonb_build_object('maturity_boundaries',levels);
  RAISE EXCEPTION 'express_test_rollback' USING ERRCODE='P9902';
 EXCEPTION WHEN SQLSTATE 'P9902' THEN
  RESET ROLE;
 END;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text)
 INTO final_state FROM pg_tables WHERE schemaname='public';
 IF baseline IS DISTINCT FROM final_state THEN RAISE EXCEPTION 'Live database rows changed after rollback tests'; END IF;
 results:=results||jsonb_build_object('all_records_unchanged',true);
 RAISE NOTICE 'EXPRESS_TEST_RESULTS %',results;
END $tests$;