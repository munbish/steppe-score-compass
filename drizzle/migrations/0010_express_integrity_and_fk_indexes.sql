CREATE INDEX quick_answers_assessment_version_idx ON public.quick_assessment_answers(assessment_id,scoring_version);
CREATE INDEX quick_results_assessment_version_idx ON public.quick_score_results(assessment_id,calculation_version);
CREATE OR REPLACE FUNCTION public.quick_assert_version(_version text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF (SELECT count(*) FROM public.quick_scoring_categories WHERE scoring_version=_version)<>8
 OR (SELECT sum(weight) FROM public.quick_scoring_categories WHERE scoring_version=_version) IS DISTINCT FROM 100::numeric
 OR (SELECT count(*) FROM public.quick_scoring_criteria WHERE scoring_version=_version)<>30
 OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria WHERE scoring_version=_version AND NOT is_active)
 OR EXISTS(SELECT 1 FROM public.quick_scoring_categories c LEFT JOIN (VALUES('legal_safety',15,4,1),('product_menu',15,4,2),('operations',15,4,3),('finance',15,4,4),('sales_marketing',10,4,5),('customer',10,4,6),('hr',10,3,7),('management_technology',10,3,8)) v(code,weight,n,display_order) ON v.code=c.category_code
 WHERE c.scoring_version=_version AND (NOT c.is_active OR v.code IS NULL OR c.weight<>v.weight OR c.expected_criteria<>v.n OR c.display_order<>v.display_order OR (SELECT count(*) FROM public.quick_scoring_criteria q WHERE q.category_id=c.id AND q.is_active)<>c.expected_criteria))
 THEN RAISE EXCEPTION 'Express methodology is not ready: exactly eight categories and 30 approved criteria are required'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.quick_guard_configuration() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE previous jsonb; code text;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Express definitions are append-only: create a new version'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('quick-version:'||NEW.scoring_version,0));
 code:=CASE WHEN TG_TABLE_NAME='quick_scoring_categories' THEN 'category_code' ELSE 'criterion_code' END;
 EXECUTE format('SELECT to_jsonb(t) - ARRAY[''id'',''created_at'',''updated_at''] FROM public.%I t WHERE scoring_version=$1 AND %I=$2',TG_TABLE_NAME,code) INTO previous USING NEW.scoring_version,to_jsonb(NEW)->>code;
 IF previous IS NOT NULL THEN
  IF previous IS DISTINCT FROM (to_jsonb(NEW)-ARRAY['id','created_at','updated_at']) THEN RAISE EXCEPTION 'Express seed conflicts with existing version'; END IF;
  RETURN NEW;
 END IF;
 IF EXISTS(SELECT 1 FROM public.quick_assessments WHERE scoring_version=NEW.scoring_version) THEN RAISE EXCEPTION 'Express version is sealed by an assessment'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.quick_guard_child() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE a public.quick_assessments; target uuid;
BEGIN
 target:=CASE WHEN TG_OP='DELETE' THEN OLD.assessment_id ELSE NEW.assessment_id END;
 SELECT * INTO a FROM public.quick_assessments WHERE id=target FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Express assessment not found'; END IF;
 IF a.status IN('completed','cancelled') THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id,NEW.assessment_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.assessment_id,OLD.created_at) THEN RAISE EXCEPTION 'Express child identity is immutable'; END IF;
 IF TG_TABLE_NAME='quick_assessment_answers' AND TG_OP='UPDATE' THEN
  IF (NEW.criterion_id,NEW.scoring_version) IS DISTINCT FROM (OLD.criterion_id,OLD.scoring_version) THEN RAISE EXCEPTION 'Express answer identity is immutable'; END IF;
 END IF;
 IF TG_TABLE_NAME='quick_report_records' AND TG_OP<>'DELETE' THEN
  IF NEW.user_id IS DISTINCT FROM a.user_id OR NEW.report_version IS DISTINCT FROM a.scoring_version THEN RAISE EXCEPTION 'Report ownership or version mismatch'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE NEW.updated_at:=now(); RETURN NEW; END IF;
END $$;