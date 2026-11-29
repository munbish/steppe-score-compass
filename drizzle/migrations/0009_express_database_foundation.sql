CREATE TABLE public.quick_scoring_categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scoring_version text NOT NULL,
 category_code text NOT NULL, name_mn text NOT NULL, name_en text NOT NULL, description_mn text NOT NULL,
 weight numeric NOT NULL CHECK(weight>0 AND weight<=100), expected_criteria integer NOT NULL CHECK(expected_criteria BETWEEN 1 AND 30),
 display_order integer NOT NULL CHECK(display_order BETWEEN 1 AND 8), is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(scoring_version,category_code), UNIQUE(scoring_version,display_order), UNIQUE(id,scoring_version)
);
GRANT SELECT ON public.quick_scoring_categories TO authenticated;
GRANT ALL ON public.quick_scoring_categories TO service_role;
ALTER TABLE public.quick_scoring_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY quick_categories_read ON public.quick_scoring_categories FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=(select auth.uid()) AND r.role IN('business_owner','staff','consultant','super_admin')));

CREATE TABLE public.quick_scoring_criteria (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scoring_version text NOT NULL, criterion_code text NOT NULL,
 category_id uuid NOT NULL, question_mn text NOT NULL CHECK(length(trim(question_mn))>0), explanation_mn text NOT NULL,
 scoring_guidance jsonb NOT NULL CHECK(jsonb_typeof(scoring_guidance)='object' AND scoring_guidance ?& ARRAY['0','1','2','3','4']),
 display_order integer NOT NULL CHECK(display_order BETWEEN 1 AND 30), is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(category_id,scoring_version) REFERENCES public.quick_scoring_categories(id,scoring_version),
 UNIQUE(scoring_version,criterion_code), UNIQUE(scoring_version,display_order), UNIQUE(id,scoring_version)
);
GRANT SELECT ON public.quick_scoring_criteria TO authenticated;
GRANT ALL ON public.quick_scoring_criteria TO service_role;
ALTER TABLE public.quick_scoring_criteria ENABLE ROW LEVEL SECURITY;
CREATE POLICY quick_criteria_read ON public.quick_scoring_criteria FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=(select auth.uid()) AND r.role IN('business_owner','staff','consultant','super_admin')));
CREATE INDEX quick_criteria_category_idx ON public.quick_scoring_criteria(category_id,scoring_version);

CREATE FUNCTION public.quick_authorized_org_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.managed_org_ids()
 UNION
 SELECT m.organization_id FROM public.organization_members m WHERE m.user_id=(select auth.uid()) AND m.member_role='staff'
 AND (select public.has_role((select auth.uid()),'staff')) AND NOT (select public.has_role((select auth.uid()),'consultant'))
$$;
REVOKE ALL ON FUNCTION public.quick_authorized_org_ids() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.quick_authorized_org_ids() TO authenticated,service_role;

CREATE TABLE public.quick_assessments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 business_type text NOT NULL CHECK(business_type IN('restaurant','cafe','canteen','catering','production','institutional')),
 business_name text NOT NULL CHECK(length(trim(business_name))>0), employee_count integer CHECK(employee_count>=0),
 branch_count integer CHECK(branch_count>=0), years_in_operation numeric CHECK(years_in_operation>=0), location text,
 scoring_version text NOT NULL DEFAULT 'express-1.0', status text NOT NULL DEFAULT 'draft' CHECK(status IN('draft','in_progress','completed','cancelled')),
 current_question integer NOT NULL DEFAULT 1 CHECK(current_question BETWEEN 1 AND 30),
 started_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((status='completed')=(completed_at IS NOT NULL)), UNIQUE(id,scoring_version)
);
GRANT SELECT ON public.quick_assessments TO authenticated;
GRANT ALL ON public.quick_assessments TO service_role;
ALTER TABLE public.quick_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY quick_assessments_read ON public.quick_assessments FOR SELECT TO authenticated USING(organization_id IN(select public.quick_authorized_org_ids()));
CREATE INDEX quick_assessments_org_created_idx ON public.quick_assessments(organization_id,created_at DESC);
CREATE INDEX quick_assessments_user_created_idx ON public.quick_assessments(user_id,created_at DESC);
CREATE INDEX quick_assessments_version_idx ON public.quick_assessments(scoring_version);

CREATE TABLE public.quick_assessment_answers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), assessment_id uuid NOT NULL, criterion_id uuid NOT NULL,
 scoring_version text NOT NULL, answer_score integer NOT NULL CHECK(answer_score BETWEEN 0 AND 4),
 answered_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(assessment_id,scoring_version) REFERENCES public.quick_assessments(id,scoring_version),
 FOREIGN KEY(criterion_id,scoring_version) REFERENCES public.quick_scoring_criteria(id,scoring_version),
 UNIQUE(assessment_id,criterion_id)
);
GRANT SELECT ON public.quick_assessment_answers TO authenticated;
GRANT ALL ON public.quick_assessment_answers TO service_role;
ALTER TABLE public.quick_assessment_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY quick_answers_read ON public.quick_assessment_answers FOR SELECT TO authenticated USING(assessment_id IN(SELECT a.id FROM public.quick_assessments a WHERE a.organization_id IN(select public.quick_authorized_org_ids())));
CREATE INDEX quick_answers_criterion_idx ON public.quick_assessment_answers(criterion_id,scoring_version);

CREATE FUNCTION public.quick_maturity_level(_score numeric) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN _score IS NULL OR _score<0 OR _score>100 THEN NULL WHEN _score<=20 THEN 'STARTER' WHEN _score<=40 THEN 'BASIC' WHEN _score<=60 THEN 'DEVELOPING' WHEN _score<=80 THEN 'ESTABLISHED' ELSE 'ADVANCED' END
$$;
REVOKE ALL ON FUNCTION public.quick_maturity_level(numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.quick_maturity_level(numeric) TO authenticated,service_role;

CREATE TABLE public.quick_score_results (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), assessment_id uuid NOT NULL UNIQUE,
 total_score numeric NOT NULL CHECK(total_score BETWEEN 0 AND 100), maturity_level text NOT NULL CHECK(maturity_level IN('STARTER','BASIC','DEVELOPING','ESTABLISHED','ADVANCED')),
 category_scores jsonb NOT NULL CHECK(jsonb_typeof(category_scores)='object'), calculation_version text NOT NULL,
 calculated_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(assessment_id,calculation_version) REFERENCES public.quick_assessments(id,scoring_version),
 CHECK(maturity_level=public.quick_maturity_level(total_score))
);
GRANT SELECT ON public.quick_score_results TO authenticated;
GRANT ALL ON public.quick_score_results TO service_role;
ALTER TABLE public.quick_score_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY quick_results_read ON public.quick_score_results FOR SELECT TO authenticated USING(assessment_id IN(SELECT a.id FROM public.quick_assessments a WHERE a.organization_id IN(select public.quick_authorized_org_ids())));

CREATE TABLE public.quick_report_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), assessment_id uuid NOT NULL REFERENCES public.quick_assessments(id),
 user_id uuid NOT NULL REFERENCES public.profiles(id), report_status text NOT NULL DEFAULT 'locked' CHECK(report_status IN('locked','pending','generated','failed')),
 report_storage_path text, report_version text NOT NULL, generated_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(assessment_id,report_version),
 CONSTRAINT quick_reports_phase_two_locked CHECK(report_status='locked' AND report_storage_path IS NULL AND generated_at IS NULL)
);
GRANT SELECT ON public.quick_report_records TO authenticated;
GRANT ALL ON public.quick_report_records TO service_role;
ALTER TABLE public.quick_report_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY quick_reports_read ON public.quick_report_records FOR SELECT TO authenticated USING(assessment_id IN(SELECT a.id FROM public.quick_assessments a WHERE a.organization_id IN(select public.quick_authorized_org_ids())));
CREATE INDEX quick_reports_user_created_idx ON public.quick_report_records(user_id,created_at DESC);

CREATE FUNCTION public.quick_assert_version(_version text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF (SELECT count(*) FROM public.quick_scoring_categories WHERE scoring_version=_version AND is_active)<>8
 OR (SELECT sum(weight) FROM public.quick_scoring_categories WHERE scoring_version=_version AND is_active) IS DISTINCT FROM 100::numeric
 OR (SELECT count(*) FROM public.quick_scoring_criteria WHERE scoring_version=_version AND is_active)<>30
 OR EXISTS(SELECT 1 FROM public.quick_scoring_categories c WHERE c.scoring_version=_version AND (NOT c.is_active OR (SELECT count(*) FROM public.quick_scoring_criteria q WHERE q.category_id=c.id AND q.is_active)<>c.expected_criteria))
 THEN RAISE EXCEPTION 'Express methodology is not ready: exactly eight categories and 30 approved criteria are required'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.quick_assert_version(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.quick_assert_version(text) TO service_role;

CREATE FUNCTION public.quick_guard_configuration() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Express definitions are append-only: create a new version'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('quick-version:'||NEW.scoring_version,0));
 IF EXISTS(SELECT 1 FROM public.quick_assessments WHERE scoring_version=NEW.scoring_version) THEN RAISE EXCEPTION 'Express version is sealed by an assessment'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.quick_guard_configuration() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER quick_categories_immutable BEFORE INSERT OR UPDATE OR DELETE ON public.quick_scoring_categories FOR EACH ROW EXECUTE FUNCTION public.quick_guard_configuration();
CREATE TRIGGER quick_criteria_immutable BEFORE INSERT OR UPDATE OR DELETE ON public.quick_scoring_criteria FOR EACH ROW EXECUTE FUNCTION public.quick_guard_configuration();

CREATE FUNCTION public.quick_guard_assessment() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Express assessments cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD.status IN('completed','cancelled') THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
  IF (NEW.id,NEW.organization_id,NEW.user_id,NEW.scoring_version,NEW.started_at,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.organization_id,OLD.user_id,OLD.scoring_version,OLD.started_at,OLD.created_at) THEN RAISE EXCEPTION 'Express identity is immutable'; END IF;
 ELSE
  PERFORM pg_advisory_xact_lock(hashtextextended('quick-version:'||NEW.scoring_version,0));
  PERFORM public.quick_assert_version(NEW.scoring_version);
  IF auth.uid() IS NOT NULL AND NEW.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Express creator mismatch' USING ERRCODE='42501'; END IF;
  IF NEW.status NOT IN('draft','in_progress') THEN RAISE EXCEPTION 'Express assessments start as draft or in progress'; END IF;
 END IF;
 IF NEW.status='completed' AND NOT EXISTS(SELECT 1 FROM public.quick_score_results WHERE assessment_id=NEW.id) THEN RAISE EXCEPTION 'Completion requires trusted results'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.quick_guard_assessment() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER quick_assessment_guard BEFORE INSERT OR UPDATE OR DELETE ON public.quick_assessments FOR EACH ROW EXECUTE FUNCTION public.quick_guard_assessment();

CREATE FUNCTION public.quick_guard_child() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE a public.quick_assessments; target uuid;
BEGIN
 target:=CASE WHEN TG_OP='DELETE' THEN OLD.assessment_id ELSE NEW.assessment_id END;
 SELECT * INTO a FROM public.quick_assessments WHERE id=target FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Express assessment not found'; END IF;
 IF a.status IN('completed','cancelled') THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id,NEW.assessment_id) IS DISTINCT FROM (OLD.id,OLD.assessment_id) THEN RAISE EXCEPTION 'Express child identity is immutable'; END IF;
 IF TG_TABLE_NAME='quick_report_records' AND TG_OP<>'DELETE' AND (NEW.user_id IS DISTINCT FROM a.user_id OR NEW.report_version IS DISTINCT FROM a.scoring_version) THEN RAISE EXCEPTION 'Report ownership or version mismatch'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
REVOKE ALL ON FUNCTION public.quick_guard_child() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER quick_answer_guard BEFORE INSERT OR UPDATE OR DELETE ON public.quick_assessment_answers FOR EACH ROW EXECUTE FUNCTION public.quick_guard_child();
CREATE TRIGGER quick_result_guard BEFORE INSERT OR UPDATE OR DELETE ON public.quick_score_results FOR EACH ROW EXECUTE FUNCTION public.quick_guard_child();
CREATE TRIGGER quick_report_guard BEFORE INSERT OR UPDATE OR DELETE ON public.quick_report_records FOR EACH ROW EXECUTE FUNCTION public.quick_guard_child();

CREATE FUNCTION public.save_quick_assessment(_payload jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); aid uuid; oid uuid; version text; action text; ans jsonb; a public.quick_assessments; k record; q public.quick_scoring_criteria; total numeric; cats jsonb; question_no integer;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_payload) IS DISTINCT FROM 'object' OR _payload ? 'user_id' THEN RAISE EXCEPTION 'Invalid Express payload'; END IF;
 aid:=nullif(_payload->>'id','')::uuid; oid:=(_payload->>'organization_id')::uuid;
 IF oid IS NULL OR oid NOT IN(SELECT public.quick_authorized_org_ids()) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 version:=coalesce(_payload->>'scoring_version','express-1.0'); action:=coalesce(_payload->>'action','save'); ans:=coalesce(_payload->'answers','{}'::jsonb); question_no:=coalesce((_payload->>'current_question')::integer,1);
 IF action NOT IN('save','complete','cancel') OR question_no NOT BETWEEN 1 AND 30 OR jsonb_typeof(ans) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid Express payload'; END IF;
 FOR k IN SELECT key,value FROM jsonb_each(ans) LOOP
  IF k.value<>'null'::jsonb THEN
   IF jsonb_typeof(k.value) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Answer must be an integer from 0 to 4'; END IF;
   IF (k.value::text)::numeric NOT BETWEEN 0 AND 4 OR (k.value::text)::numeric<>trunc((k.value::text)::numeric) THEN RAISE EXCEPTION 'Answer must be an integer from 0 to 4'; END IF;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.quick_scoring_criteria WHERE scoring_version=version AND criterion_code=k.key AND is_active) THEN RAISE EXCEPTION 'Unknown Express criterion or version'; END IF;
 END LOOP;
 IF aid IS NULL THEN
  IF NOT public.has_role(uid,'super_admin') AND (NOT public.has_role(uid,'business_owner') OR public.has_role(uid,'staff') OR public.has_role(uid,'consultant') OR NOT EXISTS(SELECT 1 FROM public.organization_members WHERE organization_id=oid AND user_id=uid AND member_role='owner')) THEN RAISE EXCEPTION 'Only organization owners or Super Admins can create Express assessments' USING ERRCODE='42501'; END IF;
  INSERT INTO public.quick_assessments(user_id,organization_id,business_type,business_name,employee_count,branch_count,years_in_operation,location,scoring_version,current_question)
  SELECT uid,o.id,coalesce(_payload->>'business_type',o.business_type),coalesce(_payload->>'business_name',o.name),(_payload->>'employee_count')::integer,(_payload->>'branch_count')::integer,(_payload->>'years_in_operation')::numeric,coalesce(_payload->>'location',o.location),version,question_no FROM public.organizations o WHERE o.id=oid RETURNING * INTO a;
  aid:=a.id;
 ELSE
  SELECT * INTO a FROM public.quick_assessments WHERE id=aid AND organization_id=oid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Assessment not found or forbidden' USING ERRCODE='42501'; END IF;
  IF a.scoring_version IS DISTINCT FROM version THEN RAISE EXCEPTION 'Assessment version mismatch'; END IF;
  IF a.status IN('completed','cancelled') THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
 END IF;
 FOR k IN SELECT key,value FROM jsonb_each(ans) LOOP
  SELECT * INTO q FROM public.quick_scoring_criteria WHERE scoring_version=version AND criterion_code=k.key;
  IF k.value='null'::jsonb THEN DELETE FROM public.quick_assessment_answers WHERE assessment_id=aid AND criterion_id=q.id;
  ELSE INSERT INTO public.quick_assessment_answers(assessment_id,criterion_id,scoring_version,answer_score) VALUES(aid,q.id,version,(k.value::text)::integer)
   ON CONFLICT(assessment_id,criterion_id) DO UPDATE SET answer_score=excluded.answer_score,answered_at=now(),updated_at=now(); END IF;
 END LOOP;
 IF action='complete' THEN
  PERFORM public.quick_assert_version(version);
  IF (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>30 THEN RAISE EXCEPTION 'All 30 Express answers are required'; END IF;
  SELECT sum(x.percent*x.weight/100),jsonb_object_agg(x.category_code,jsonb_build_object('percent',x.percent,'weight',x.weight,'weighted_score',x.percent*x.weight/100,'criteria_count',x.n)) INTO total,cats
  FROM(SELECT c.category_code,c.weight,count(q.id) n,sum(v.answer_score)::numeric/(count(q.id)*4)*100 percent
   FROM public.quick_scoring_categories c JOIN public.quick_scoring_criteria q ON q.category_id=c.id
   JOIN public.quick_assessment_answers v ON v.criterion_id=q.id AND v.assessment_id=aid
   WHERE c.scoring_version=version GROUP BY c.id,c.category_code,c.weight) x;
  INSERT INTO public.quick_score_results(assessment_id,total_score,maturity_level,category_scores,calculation_version) VALUES(aid,total,public.quick_maturity_level(total),cats,version);
  INSERT INTO public.quick_report_records(assessment_id,user_id,report_version) VALUES(aid,a.user_id,version);
 END IF;
 UPDATE public.quick_assessments SET current_question=question_no,
  business_type=coalesce(_payload->>'business_type',business_type),business_name=coalesce(_payload->>'business_name',business_name),
  employee_count=CASE WHEN _payload ? 'employee_count' THEN (_payload->>'employee_count')::integer ELSE employee_count END,
  branch_count=CASE WHEN _payload ? 'branch_count' THEN (_payload->>'branch_count')::integer ELSE branch_count END,
  years_in_operation=CASE WHEN _payload ? 'years_in_operation' THEN (_payload->>'years_in_operation')::numeric ELSE years_in_operation END,
  location=CASE WHEN _payload ? 'location' THEN _payload->>'location' ELSE location END,
  status=CASE WHEN action='complete' THEN 'completed' WHEN action='cancel' THEN 'cancelled' WHEN EXISTS(SELECT 1 FROM public.quick_assessment_answers WHERE assessment_id=aid) THEN 'in_progress' ELSE 'draft' END,
  completed_at=CASE WHEN action='complete' THEN now() ELSE NULL END WHERE id=aid;
 RETURN aid;
END $$;
REVOKE ALL ON FUNCTION public.save_quick_assessment(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_quick_assessment(jsonb) TO authenticated,service_role;

REVOKE ALL ON public.quick_scoring_categories,public.quick_scoring_criteria,public.quick_assessments,public.quick_assessment_answers,public.quick_score_results,public.quick_report_records FROM anon;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.quick_scoring_categories,public.quick_scoring_criteria,public.quick_assessments,public.quick_assessment_answers,public.quick_score_results,public.quick_report_records FROM authenticated;

INSERT INTO public.quick_scoring_categories(scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order)
VALUES
 ('express-1.0','legal_safety','Хууль эрх зүй ба хүнсний аюулгүй байдал','Legal & Food Safety','Хууль эрх зүй болон хүнсний аюулгүй байдлын хэрэгжилт.',15,4,1),
 ('express-1.0','product_menu','Бүтээгдэхүүн ба цэсийн удирдлага','Product & Menu Management','Бүтээгдэхүүн болон цэсийн удирдлага.',15,4,2),
 ('express-1.0','operations','Үйл ажиллагааны удирдлага','Operations Management','Үйл ажиллагааны зохион байгуулалт.',15,4,3),
 ('express-1.0','finance','Санхүү ба ашигт ажиллагаа','Finance & Profitability','Санхүүгийн хяналт болон ашигт ажиллагаа.',15,4,4),
 ('express-1.0','sales_marketing','Борлуулалт ба маркетинг','Sales & Marketing','Борлуулалт болон маркетингийн удирдлага.',10,4,5),
 ('express-1.0','customer','Хэрэглэгчийн туршлага','Customer Experience','Хэрэглэгчийн үйлчилгээ болон туршлага.',10,4,6),
 ('express-1.0','hr','Хүний нөөц','Human Resources','Хүний нөөцийн удирдлага.',10,3,7),
 ('express-1.0','management_technology','Удирдлага ба технологи','Management & Technology','Бизнесийн удирдлага болон технологийн хэрэглээ.',10,3,8)
ON CONFLICT(scoring_version,category_code) DO NOTHING;
COMMENT ON TABLE public.quick_scoring_criteria IS 'Express criteria await the exact approved 30-question specification; no placeholder production questions are seeded.';
COMMENT ON TABLE public.quick_report_records IS 'Phase 2 reservations only: locked, without entitlement, report generation or storage paths.';