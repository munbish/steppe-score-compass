-- Execute through an authorized migration session, never an exposed RPC.
-- All fixtures and test role changes roll back in the sentinel subtransaction.
DO $tests$
DECLARE
 actor uuid; other_user uuid; org uuid:=gen_random_uuid(); foreign_org uuid:=gen_random_uuid();
 aid uuid; foreign_aid uuid; free_lead uuid:=gen_random_uuid(); own_lead uuid:=gen_random_uuid();
 private_lead uuid:=gen_random_uuid(); assigned_lead uuid:=gen_random_uuid(); foreign_lead uuid:=gen_random_uuid();
 own_project uuid:=gen_random_uuid(); private_project uuid:=gen_random_uuid(); new_lead uuid; new_project uuid;
 r text; t text; cmd text; n int; changed int; denied boolean; answers jsonb; baseline jsonb; final_state jsonb;
BEGIN
 SELECT id INTO actor FROM public.profiles WHERE email LIKE 'agent-test+%' ORDER BY created_at DESC LIMIT 1;
 SELECT id INTO other_user FROM public.profiles WHERE id<>actor LIMIT 1;
 IF actor IS NULL OR other_user IS NULL THEN RAISE EXCEPTION 'Temporary test user and another existing profile required'; END IF;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO baseline FROM pg_tables WHERE schemaname='public';
 BEGIN
 PERFORM set_config('request.jwt.claim.sub','',true);
 DELETE FROM public.user_roles WHERE user_id=actor;
 INSERT INTO public.user_roles(user_id,role) VALUES(actor,'super_admin'),(actor,'consultant');
 INSERT INTO public.organizations(id,name,created_by,consultant_id) VALUES(org,'Rollback own client',actor,actor),(foreign_org,'Rollback foreign client',other_user,NULL);
 INSERT INTO public.organization_members(organization_id,user_id,member_role) VALUES(org,other_user,'staff');
 UPDATE public.profiles SET work_email='team-test@example.com' WHERE id=other_user;
 INSERT INTO public.crm_leads(id,company_name,organization_id,project_owner) VALUES(free_lead,'Free',NULL,NULL),(own_lead,'Own private',NULL,actor),(private_lead,'Other private',NULL,other_user),(assigned_lead,'Assigned',org,other_user),(foreign_lead,'Foreign',foreign_org,actor);
 INSERT INTO public.consulting_projects(id,title,lead_id) VALUES(own_project,'Own project',own_lead),(private_project,'Private project',private_lead);
 SELECT jsonb_object_agg(cat||'-'||lpad(i::text,2,'0'),5) INTO answers FROM unnest(ARRAY['financial','operations','sales','marketing','customer','hr','safety']) cat CROSS JOIN generate_series(1,10) i;
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 SET LOCAL ROLE authenticated;
 aid:=public.save_assessment_bundle(jsonb_build_object('organization_id',org,'step',6,'complete',true,'profile','{}'::jsonb,'financial',jsonb_build_object('revenue',1000,'foodCost',300),'answers',answers,'notes','{}'::jsonb));
 foreign_aid:=public.save_assessment_bundle(jsonb_build_object('organization_id',foreign_org,'step',1,'complete',false,'profile','{}'::jsonb,'financial','{}'::jsonb,'answers','{}'::jsonb,'notes','{}'::jsonb));
 RESET ROLE;
 PERFORM set_config('request.jwt.claim.sub','',true);
 INSERT INTO public.recommendations(assessment_id,organization_id,content) VALUES(aid,org,'{}'),(foreign_aid,foreign_org,'{}');
 FOREACH r IN ARRAY ARRAY['super_admin','consultant','business_owner','staff'] LOOP
 DELETE FROM public.user_roles WHERE user_id=actor;
 INSERT INTO public.user_roles(user_id,role) VALUES(actor,r::public.app_role);
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 SET LOCAL ROLE authenticated;
 SELECT count(*) INTO n FROM public.organizations WHERE id=org;
 IF n<>1 THEN RAISE EXCEPTION '% own organization denied',r; END IF;
 SELECT count(*) INTO n FROM public.organizations WHERE id=foreign_org;
 IF n<>(CASE WHEN r='super_admin' THEN 1 ELSE 0 END) THEN RAISE EXCEPTION '% foreign tenant exposed',r; END IF;
 SELECT count(*) INTO n FROM public.scoring_versions WHERE version='1.0';
 IF n<>(CASE WHEN r IN('super_admin','consultant') THEN 1 ELSE 0 END) THEN RAISE EXCEPTION '% scoring configuration rule failed',r; END IF;
 SELECT count(*) INTO n FROM public.audit_logs;
 IF (r='super_admin' AND n=0) OR (r<>'super_admin' AND n<>0) THEN RAISE EXCEPTION '% audit reading rule failed',r; END IF;
 SELECT count(*) INTO n FROM public.recommendations WHERE organization_id=org;
 IF n<>1 THEN RAISE EXCEPTION '% own recommendation denied',r; END IF;
 SELECT count(*) INTO n FROM public.recommendations WHERE organization_id=foreign_org;
 IF n<>(CASE WHEN r='super_admin' THEN 1 ELSE 0 END) THEN RAISE EXCEPTION '% foreign recommendation exposed',r; END IF;
 SELECT count(*) INTO n FROM public.crm_leads WHERE id IN(free_lead,own_lead,private_lead,assigned_lead,foreign_lead);
 IF n<>(CASE WHEN r='super_admin' THEN 5 WHEN r='consultant' THEN 3 ELSE 0 END) THEN RAISE EXCEPTION '% CRM read rule failed, count %',r,n; END IF;
 SELECT count(*) INTO n FROM public.consulting_projects WHERE id IN(own_project,private_project);
 IF n<>(CASE WHEN r='super_admin' THEN 2 WHEN r='consultant' THEN 1 ELSE 0 END) THEN RAISE EXCEPTION '% project read rule failed',r; END IF;
 FOREACH t IN ARRAY ARRAY['audit_logs','recommendations'] LOOP
 FOREACH cmd IN ARRAY ARRAY['INSERT','UPDATE','DELETE','TRUNCATE'] LOOP
 IF has_table_privilege(current_user,'public.'||t,cmd) THEN RAISE EXCEPTION '% retains % privilege on %',r,cmd,t; END IF;
 END LOOP;
 END LOOP;
 denied:=false; BEGIN INSERT INTO public.audit_logs(actor_id,action) VALUES(actor,'forged'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION '% can forge audit',r; END IF;
 denied:=false; BEGIN INSERT INTO public.recommendations(assessment_id,organization_id,content) VALUES(aid,org,'{}'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION '% can forge recommendation',r; END IF;
 IF r='staff' THEN
 denied:=false; BEGIN PERFORM public.get_organization_contacts(org); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Staff can view restricted contacts'; END IF;
 ELSE
 SELECT count(*) INTO n FROM public.get_organization_contacts(org);
 IF n<>2 THEN RAISE EXCEPTION '% contacts denied',r; END IF;
 SELECT count(*) INTO n FROM public.get_organization_contacts(org) WHERE user_id=other_user AND work_email='team-test@example.com' AND membership_role='staff';
 IF n<>1 THEN RAISE EXCEPTION '% minimal contact readback failed',r; END IF;
 END IF;
 IF r<>'super_admin' THEN
 denied:=false; BEGIN PERFORM public.get_organization_contacts(foreign_org); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION '% foreign contacts exposed',r; END IF;
 SELECT count(*) INTO n FROM public.profiles WHERE id=other_user;
 IF n<>0 THEN RAISE EXCEPTION '% full foreign profile exposed',r; END IF;
 denied:=false; BEGIN PERFORM public.save_assessment_bundle(jsonb_build_object('id',foreign_aid,'organization_id',foreign_org,'step',1,'complete',false,'profile','{}'::jsonb,'financial','{}'::jsonb,'answers','{}'::jsonb,'notes','{}'::jsonb)); EXCEPTION WHEN raise_exception THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION '% foreign assessment writable',r; END IF;
 END IF;
 PERFORM public.save_assessment_bundle(jsonb_build_object('id',aid,'organization_id',org,'step',6,'complete',true,'profile','{}'::jsonb,'financial',jsonb_build_object('revenue',1000,'foodCost',300),'answers',answers,'notes','{}'::jsonb));
 SELECT count(*) INTO n FROM public.assessment_answers WHERE assessment_id=aid;
 IF n<>70 THEN RAISE EXCEPTION '% 70-criterion regression',r; END IF;
 SELECT count(*) INTO n FROM public.score_results WHERE assessment_id=aid AND overall=100 AND coverage=100 AND (kpis->>'foodCost')::numeric=30;
 IF n<>1 THEN RAISE EXCEPTION '% assessment scoring regression',r; END IF;
 new_lead:=gen_random_uuid();
 denied:=false; BEGIN INSERT INTO public.crm_leads(id,company_name,project_owner) VALUES(new_lead,'CRUD test',actor); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF denied IS DISTINCT FROM (r IN('staff','business_owner')) THEN RAISE EXCEPTION '% CRM INSERT rule failed',r; END IF;
 IF NOT denied THEN
 UPDATE public.crm_leads SET next_action='updated' WHERE id=new_lead; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION '% CRM UPDATE denied',r; END IF;
 INSERT INTO public.consulting_projects(title,lead_id) VALUES('CRUD project',new_lead) RETURNING id INTO new_project;
 UPDATE public.consulting_projects SET status='updated' WHERE id=new_project; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION '% project UPDATE denied',r; END IF;
 DELETE FROM public.consulting_projects WHERE id=new_project; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION '% project DELETE denied',r; END IF;
 DELETE FROM public.crm_leads WHERE id=new_lead; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION '% CRM DELETE denied',r; END IF;
 END IF;
 IF r<>'super_admin' THEN
 UPDATE public.crm_leads SET next_action='forged' WHERE id=private_lead; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>0 THEN RAISE EXCEPTION '% private lead UPDATE allowed',r; END IF;
 DELETE FROM public.crm_leads WHERE id=private_lead; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>0 THEN RAISE EXCEPTION '% private lead DELETE allowed',r; END IF;
 UPDATE public.consulting_projects SET status='forged' WHERE id=private_project; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>0 THEN RAISE EXCEPTION '% private project UPDATE allowed',r; END IF;
 DELETE FROM public.consulting_projects WHERE id=private_project; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>0 THEN RAISE EXCEPTION '% private project DELETE allowed',r; END IF;
 denied:=false; BEGIN INSERT INTO public.consulting_projects(title,lead_id,organization_id) VALUES('Spoof link',private_lead,org); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION '% private project INSERT allowed',r; END IF;
 END IF;
 IF r='consultant' THEN
 UPDATE public.crm_leads SET project_owner=actor WHERE id=free_lead; GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'Unassigned lead claim denied'; END IF;
 denied:=false; BEGIN UPDATE public.crm_leads SET project_owner=NULL WHERE id=own_lead; EXCEPTION WHEN raise_exception THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Private lead disclosure allowed'; END IF;
 END IF;
 RESET ROLE;
 PERFORM set_config('request.jwt.claim.sub','',true);
 END LOOP;
 RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='Passed: rollback all security fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
 END;
 SELECT jsonb_object_agg(tablename,query_to_xml(format('SELECT count(*) AS n, md5(coalesce(string_agg(md5(to_jsonb(x)::text),'''' ORDER BY md5(to_jsonb(x)::text)),'''')) AS digest FROM public.%I x',tablename),false,false,'')::text) INTO final_state FROM pg_tables WHERE schemaname='public';
 IF baseline<>final_state THEN RAISE EXCEPTION 'Existing records changed after fixture rollback'; END IF;
 RAISE NOTICE 'PASS: four roles, eight scenarios, CRM CRUD, contact privacy, 70 criteria and unchanged records';
END $tests$;