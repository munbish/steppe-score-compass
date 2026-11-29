CREATE OR REPLACE FUNCTION public.managed_org_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT o.id FROM public.organizations o WHERE public.has_role(auth.uid(),'super_admin') OR (public.has_role(auth.uid(),'consultant') AND o.consultant_id=auth.uid()) OR (NOT public.has_role(auth.uid(),'consultant') AND NOT public.has_role(auth.uid(),'staff') AND public.has_role(auth.uid(),'business_owner') AND EXISTS (SELECT 1 FROM public.organization_members m WHERE m.organization_id=o.id AND m.user_id=auth.uid() AND m.member_role='owner')) $$;
REVOKE EXECUTE ON FUNCTION public.managed_org_ids() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.managed_org_ids() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.editable_org_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.managed_org_ids() UNION SELECT m.organization_id FROM public.organization_members m WHERE m.user_id=auth.uid() AND public.has_role(auth.uid(),'staff') AND NOT public.has_role(auth.uid(),'consultant') $$;
ALTER POLICY "Update accessible orgs" ON public.organizations USING (id IN (SELECT public.managed_org_ids())) WITH CHECK (id IN (SELECT public.managed_org_ids()));
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['recommendations','uploaded_documents'] LOOP
 EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (organization_id IN (SELECT public.managed_org_ids()))','Insert '||t,t);
 EXECUTE format('ALTER POLICY %I ON public.%I USING (organization_id IN (SELECT public.managed_org_ids())) WITH CHECK (organization_id IN (SELECT public.managed_org_ids()))','Update '||t,t);
 EXECUTE format('ALTER POLICY %I ON public.%I USING (organization_id IN (SELECT public.managed_org_ids()))','Delete '||t,t);
END LOOP; END $$;
ALTER POLICY "Upload own organization files" ON storage.objects WITH CHECK (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.managed_org_ids() id));
ALTER POLICY "Update own organization files" ON storage.objects USING (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.managed_org_ids() id)) WITH CHECK (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.managed_org_ids() id));
ALTER POLICY "Delete own organization files" ON storage.objects USING (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.managed_org_ids() id));
CREATE OR REPLACE FUNCTION public.guard_organization_identity() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF TG_OP='INSERT' AND NEW.consultant_id IS NOT NULL AND auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Only Super Admin can assign a consultant'; END IF;
 IF TG_OP='UPDATE' THEN IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN RAISE EXCEPTION 'Organization creator is immutable'; END IF; IF NEW.consultant_id IS DISTINCT FROM OLD.consultant_id AND auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Only Super Admin can assign a consultant'; END IF; END IF;
 IF NEW.consultant_id IS NOT NULL AND NOT public.has_role(NEW.consultant_id,'consultant') THEN RAISE EXCEPTION 'Assigned user must be a consultant'; END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.ratio_value(a numeric,b numeric,m numeric DEFAULT 100) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN a IS NOT NULL AND b>0 THEN a/b*m ELSE NULL END $$;
REVOKE EXECUTE ON FUNCTION public.ratio_value(numeric,numeric,numeric) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.ratio_value(numeric,numeric,numeric) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.validate_answer_value() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.criterion_id !~ '^(financial|operations|sales|marketing|customer|hr|safety)-(0[1-9]|10)$' OR (NEW.score IS NOT NULL AND NEW.score NOT BETWEEN 0 AND 5) THEN RAISE EXCEPTION 'Invalid criterion or score'; END IF; RETURN NEW; END $$;
CREATE TRIGGER validate_answer_value BEFORE INSERT OR UPDATE ON public.assessment_answers FOR EACH ROW EXECUTE FUNCTION public.validate_answer_value();
CREATE OR REPLACE FUNCTION public.save_assessment_bundle(_payload jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE aid uuid:=nullif(_payload->>'id','')::uuid; oid uuid:=(_payload->>'organization_id')::uuid; ans jsonb:=_payload->'answers'; f jsonb:=_payload->'financial'; cats jsonb; k jsonb; overall numeric; assessed int; cat_count int; finished boolean:=coalesce((_payload->>'complete')::boolean,false); step_no int:=(_payload->>'step')::int; r numeric; dc numeric; op numeric; gp numeric; rows_changed int;
BEGIN
 IF auth.uid() IS NULL OR oid NOT IN (SELECT public.editable_org_ids()) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF step_no NOT BETWEEN 1 AND 6 OR jsonb_typeof(ans)<>'object' OR jsonb_typeof(f)<>'object' OR jsonb_typeof(_payload->'profile')<>'object' THEN RAISE EXCEPTION 'Invalid assessment payload'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_each(ans) a WHERE a.key !~ '^(financial|operations|sales|marketing|customer|hr|safety)-(0[1-9]|10)$' OR (a.value<>'null'::jsonb AND (jsonb_typeof(a.value)<>'number' OR (a.value::text)::numeric NOT BETWEEN 0 AND 5 OR (a.value::text)::numeric<>trunc((a.value::text)::numeric)))) THEN RAISE EXCEPTION 'Invalid answer'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_each(f) x WHERE x.value<>'null'::jsonb AND jsonb_typeof(x.value)<>'number') THEN RAISE EXCEPTION 'Invalid financial value'; END IF;
 SELECT count(*) INTO assessed FROM jsonb_each(ans) a WHERE a.value<>'null'::jsonb;
 IF finished AND assessed<>70 THEN RAISE EXCEPTION 'All 70 criteria are required'; END IF;
 IF aid IS NULL THEN INSERT INTO public.assessments(organization_id,current_step,status,scoring_version,created_by,period,completed_at) VALUES(oid,step_no,CASE WHEN finished THEN 'completed' ELSE 'draft' END,'1.0',auth.uid(),to_char(now(),'YYYY-MM'),CASE WHEN finished THEN now() END) RETURNING id INTO aid;
 ELSE PERFORM 1 FROM public.assessments WHERE id=aid AND organization_id=oid AND scoring_version='1.0' FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Assessment not found or forbidden'; END IF;
 UPDATE public.assessments SET current_step=step_no,status=CASE WHEN finished THEN 'completed' ELSE 'draft' END,completed_at=CASE WHEN finished THEN now() END,updated_at=now() WHERE id=aid AND organization_id=oid;
 GET DIAGNOSTICS rows_changed=ROW_COUNT; IF rows_changed<>1 THEN RAISE EXCEPTION 'Assessment update forbidden'; END IF; END IF;
 INSERT INTO public.business_profiles(assessment_id,organization_id,data) VALUES(aid,oid,_payload->'profile') ON CONFLICT(assessment_id) DO UPDATE SET data=excluded.data,updated_at=now();
 INSERT INTO public.financial_records(assessment_id,organization_id,data) VALUES(aid,oid,f) ON CONFLICT(assessment_id) DO UPDATE SET data=excluded.data,updated_at=now();
 DELETE FROM public.assessment_answers WHERE assessment_id=aid;
 INSERT INTO public.assessment_answers(assessment_id,organization_id,criterion_id,score,note) SELECT aid,oid,a.key,CASE WHEN a.value='null'::jsonb THEN NULL ELSE (a.value::text)::int END,coalesce(_payload->'notes'->>a.key,'') FROM jsonb_each(ans) a;
 SELECT jsonb_object_agg(c.id,c.score),sum(c.score),count(c.score) INTO cats,overall,cat_count FROM (SELECT v.id,avg((a.value::text)::numeric)/5*v.weight AS score FROM (VALUES ('financial',25),('operations',20),('sales',15),('marketing',10),('customer',10),('hr',10),('safety',10)) v(id,weight) LEFT JOIN jsonb_each(ans) a ON split_part(a.key,'-',1)=v.id AND a.value<>'null'::jsonb GROUP BY v.id,v.weight) c;
 IF cat_count<>7 THEN overall:=NULL; END IF;
 r:=(f->>'revenue')::numeric; dc:=(f->>'directCost')::numeric; gp:=r-dc; op:=gp-(f->>'operatingExpenses')::numeric;
 k:=jsonb_build_object('foodCost',public.ratio_value((f->>'foodCost')::numeric,r),'laborCost',public.ratio_value((f->>'laborCost')::numeric,r),'grossProfit',gp,'grossMargin',public.ratio_value(gp,r),'operatingProfit',op,'operatingMargin',public.ratio_value(op,r),'netMargin',public.ratio_value((f->>'netProfit')::numeric,r),'averageCheck',public.ratio_value(r,(f->>'transactions')::numeric,1),'revenuePerEmployee',public.ratio_value(r,(f->>'fte')::numeric,1),'revenuePerSeat',public.ratio_value(r,(f->>'seats')::numeric,1),'foodWaste',public.ratio_value((f->>'wasteCost')::numeric,(f->>'foodCost')::numeric),'repeatRate',public.ratio_value((f->>'repeatCustomers')::numeric,(f->>'totalCustomers')::numeric),'salesGrowth',public.ratio_value(r-(f->>'previousRevenue')::numeric,(f->>'previousRevenue')::numeric),'breakEven',public.ratio_value((f->>'fixedCosts')::numeric,(f->>'contributionMarginRatio')::numeric,1));
 INSERT INTO public.score_results(assessment_id,organization_id,overall,coverage,category_scores,kpis) VALUES(aid,oid,overall,assessed::numeric/70*100,cats,k) ON CONFLICT(assessment_id) DO UPDATE SET overall=excluded.overall,coverage=excluded.coverage,category_scores=excluded.category_scores,kpis=excluded.kpis,updated_at=now(); RETURN aid;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_assessment_bundle(jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.save_assessment_bundle(jsonb) TO authenticated,service_role;