DO $tests$
DECLARE actor uuid; org uuid:=gen_random_uuid(); other_org uuid:=gen_random_uuid(); aid uuid; foreign_aid uuid; answers jsonb; role_name text; table_name text; own_n integer; foreign_n integer; baseline jsonb; final_state jsonb; checks integer:=0;
BEGIN
 SELECT id INTO actor FROM public.profiles ORDER BY created_at LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Existing profile required'; END IF;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO baseline FROM pg_tables WHERE schemaname='public';
 BEGIN
  PERFORM set_config('request.jwt.claim.sub','',true);
  DELETE FROM public.user_roles WHERE user_id=actor;
  INSERT INTO public.user_roles(user_id,role) VALUES(actor,'super_admin'),(actor,'consultant');
  INSERT INTO public.organizations(id,name,created_by,consultant_id) VALUES(org,'Universal child own rollback',actor,actor),(other_org,'Universal child isolated rollback',actor,NULL);
  DELETE FROM public.organization_members WHERE organization_id=other_org;
  SELECT jsonb_object_agg(criterion_code,4) INTO answers FROM public.quick_scoring_criteria WHERE scoring_version='universal-1.1';
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  aid:=public.save_quick_assessment(jsonb_build_object('organization_id',org,'business_type','restaurant','answers',answers,'action','complete'));
  foreign_aid:=public.save_quick_assessment(jsonb_build_object('organization_id',other_org,'business_type','cafe','answers',answers,'action','complete'));
  RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
  FOREACH role_name IN ARRAY ARRAY['business_owner','staff','consultant','super_admin'] LOOP
   DELETE FROM public.user_roles WHERE user_id=actor;
   INSERT INTO public.user_roles(user_id,role) VALUES(actor,role_name::public.app_role);
   UPDATE public.organization_members SET member_role=CASE WHEN role_name='staff' THEN 'staff' ELSE 'owner' END WHERE organization_id=org;
   PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
   FOREACH table_name IN ARRAY ARRAY['quick_assessment_answers','quick_score_results','quick_report_records'] LOOP
    EXECUTE format('SELECT count(*) FROM public.%I WHERE assessment_id=$1',table_name) INTO own_n USING aid;
    EXECUTE format('SELECT count(*) FROM public.%I WHERE assessment_id=$1',table_name) INTO foreign_n USING foreign_aid;
    IF own_n<>(CASE WHEN table_name='quick_assessment_answers' THEN 30 ELSE 1 END) THEN RAISE EXCEPTION '% cannot read own %',role_name,table_name; END IF;
    IF foreign_n<>(CASE WHEN role_name='super_admin' THEN own_n ELSE 0 END) THEN RAISE EXCEPTION '% exposed foreign %',role_name,table_name; END IF;
    checks:=checks+1;
   END LOOP;
   RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true);
  END LOOP;
  DELETE FROM public.user_roles WHERE user_id=actor;
  INSERT INTO public.user_roles(user_id,role) VALUES(actor,'consultant'),(actor,'business_owner');
  INSERT INTO public.organization_members(organization_id,user_id,member_role) VALUES(other_org,actor,'owner');
  PERFORM set_config('request.jwt.claim.sub',actor::text,true); SET LOCAL ROLE authenticated;
  SELECT count(*) INTO foreign_n FROM public.quick_assessments WHERE id=foreign_aid;
  IF foreign_n<>0 THEN RAISE EXCEPTION 'Consultant owner role bypassed assignment'; END IF;
  checks:=checks+1;
  RESET ROLE;
  RAISE EXCEPTION 'rollback child fixtures' USING ERRCODE='P9903';
 EXCEPTION WHEN SQLSTATE 'P9903' THEN RESET ROLE;
 END;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO final_state FROM pg_tables WHERE schemaname='public';
 IF baseline IS DISTINCT FROM final_state THEN RAISE EXCEPTION 'Child tenant tests changed records'; END IF;
 IF checks<>13 THEN RAISE EXCEPTION 'Expected 13 child tenant/role checks'; END IF;
 COMMENT ON TABLE public.quick_assessment_answers IS 'Phase 2 live verification: 12 child-table read/isolation checks across four roles and three tables passed; consultant multi-role assignment bypass denied; all record fingerprints unchanged after rollback.';
END $tests$;