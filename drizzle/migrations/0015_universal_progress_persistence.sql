DO $fix$
DECLARE original text; definition text;
BEGIN
 SELECT pg_get_functiondef('public.save_quick_assessment(jsonb)'::regprocedure) INTO original;
 definition:=replace(original,'question_no:=coalesce((_payload->>''current_question'')::integer,1);','question_no:=coalesce((_payload->>''current_question'')::integer,(SELECT current_question FROM public.quick_assessments WHERE id=aid AND organization_id=oid),1);');
 definition:=replace(definition,'UPDATE public.quick_assessments SET current_question=question_no,','UPDATE public.quick_assessments SET current_question=CASE WHEN action=''complete'' THEN 30 ELSE question_no END,');
 IF definition=original THEN RAISE EXCEPTION 'Unexpected Express progress implementation'; END IF;
 EXECUTE definition;
END $fix$;
DO $tests$
DECLARE actor uuid; org uuid:=gen_random_uuid(); aid uuid; ans jsonb; denied boolean; baseline jsonb; final_state jsonb;
BEGIN
 SELECT id INTO actor FROM public.profiles ORDER BY created_at LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Existing profile required'; END IF;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO baseline FROM pg_tables WHERE schemaname='public';
 BEGIN
  PERFORM set_config('request.jwt.claim.sub','',true);
  DELETE FROM public.user_roles WHERE user_id=actor;
  INSERT INTO public.user_roles(user_id,role) VALUES(actor,'business_owner');
  INSERT INTO public.organizations(id,name,created_by) VALUES(org,'Universal progress rollback',actor);
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  aid:=public.save_quick_assessment(jsonb_build_object('organization_id',org,'business_type','bakery','current_question',9,'answers','{"Q01":1}'::jsonb));
  PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q02":2}'::jsonb));
  IF (SELECT current_question FROM public.quick_assessments WHERE id=aid)<>9 THEN RAISE EXCEPTION 'Autosave lost question position'; END IF;
  IF (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>2 THEN RAISE EXCEPTION 'Autosave lost existing answers'; END IF;
  denied:=false;
  BEGIN PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q03":3}'::jsonb,'action','complete')); EXCEPTION WHEN raise_exception THEN denied:=true; END;
  IF NOT denied OR (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>2 THEN RAISE EXCEPTION 'Failed completion was not atomic'; END IF;
  IF EXISTS(SELECT 1 FROM public.quick_score_results WHERE assessment_id=aid) THEN RAISE EXCEPTION 'Partial assessment has calculated results'; END IF;
  PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers','{"Q02":null}'::jsonb));
  IF (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>1 THEN RAISE EXCEPTION 'Clearing an answer failed'; END IF;
  SELECT jsonb_object_agg(criterion_code,4) INTO ans FROM public.quick_scoring_criteria WHERE scoring_version='universal-1.1';
  PERFORM public.save_quick_assessment(jsonb_build_object('id',aid,'organization_id',org,'answers',ans,'action','complete'));
  IF (SELECT current_question FROM public.quick_assessments WHERE id=aid)<>30 OR (SELECT total_score FROM public.quick_score_results WHERE assessment_id=aid)<>100 THEN RAISE EXCEPTION 'Completed progress/result readback failed'; END IF;
  RESET ROLE;
  RAISE EXCEPTION 'rollback progress fixtures' USING ERRCODE='P9904';
 EXCEPTION WHEN SQLSTATE 'P9904' THEN RESET ROLE;
 END;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO final_state FROM pg_tables WHERE schemaname='public';
 IF baseline IS DISTINCT FROM final_state THEN RAISE EXCEPTION 'Progress tests changed records'; END IF;
 COMMENT ON TABLE public.quick_assessments IS 'Phase 2 live verification: autosave preserves question position and existing answers, null clears an answer, incomplete completion rolls back all changes, partial assessments have no fabricated result, completion records question 30 and score 100; all fixtures rolled back.';
END $tests$;