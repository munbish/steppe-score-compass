CREATE OR REPLACE FUNCTION public.quick_guard_assessment() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Express assessments cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.organization_id,NEW.user_id,NEW.scoring_version,NEW.started_at,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.organization_id,OLD.user_id,OLD.scoring_version,OLD.started_at,OLD.created_at) THEN RAISE EXCEPTION 'Express identity is immutable'; END IF;
  IF OLD.status IN('completed','cancelled') AND (OLD.scoring_version<>'quick-2.0' OR (to_jsonb(NEW)-ARRAY['payment_status','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['payment_status','updated_at'])) THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
 ELSE
  PERFORM pg_advisory_xact_lock(hashtextextended('quick-version:'||NEW.scoring_version,0));
  PERFORM public.quick_assert_version(NEW.scoring_version);
  IF auth.uid() IS NOT NULL AND NEW.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Express creator mismatch' USING ERRCODE='42501'; END IF;
  IF NEW.status NOT IN('draft','in_progress') THEN RAISE EXCEPTION 'Express assessments start as draft or in progress'; END IF;
 END IF;
 IF NEW.status='completed' AND NOT EXISTS(SELECT 1 FROM public.quick_score_results WHERE assessment_id=NEW.id) THEN RAISE EXCEPTION 'Completion requires trusted results'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.quick_guard_child() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; target uuid;
BEGIN
 target:=CASE WHEN TG_OP='DELETE' THEN OLD.assessment_id ELSE NEW.assessment_id END;
 SELECT * INTO a FROM public.quick_assessments WHERE id=target FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Express assessment not found'; END IF;
 IF a.status IN('completed','cancelled') AND (TG_OP='DELETE' OR TG_TABLE_NAME<>'quick_report_records' OR a.scoring_version<>'quick-2.0') THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id,NEW.assessment_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.assessment_id,OLD.created_at) THEN RAISE EXCEPTION 'Express child identity is immutable'; END IF;
 IF TG_TABLE_NAME='quick_assessment_answers' AND TG_OP='UPDATE' AND (NEW.criterion_id,NEW.scoring_version) IS DISTINCT FROM (OLD.criterion_id,OLD.scoring_version) THEN RAISE EXCEPTION 'Express answer identity is immutable'; END IF;
 IF TG_TABLE_NAME='quick_report_records' AND TG_OP<>'DELETE' AND (NEW.user_id IS DISTINCT FROM a.user_id OR NEW.report_version IS DISTINCT FROM a.scoring_version) THEN RAISE EXCEPTION 'Report ownership or version mismatch'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE NEW.updated_at:=now(); RETURN NEW; END IF;
END $function$;
CREATE OR REPLACE FUNCTION public.validate_payment_org() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.orders WHERE id=NEW.order_id AND organization_id IS NOT DISTINCT FROM NEW.organization_id) THEN RAISE EXCEPTION 'Payment organization mismatch'; END IF;
 RETURN NEW;
END $function$;
DROP POLICY quick_assessments_read ON public.quick_assessments;
CREATE POLICY quick_assessments_read ON public.quick_assessments FOR SELECT TO authenticated USING (organization_id IN(SELECT public.quick_authorized_org_ids()) OR (select public.has_role((select auth.uid()),'super_admin')));
DROP POLICY quick_answers_read ON public.quick_assessment_answers;
CREATE POLICY quick_answers_read ON public.quick_assessment_answers FOR SELECT TO authenticated USING (assessment_id IN(SELECT a.id FROM public.quick_assessments a WHERE a.organization_id IN(SELECT public.quick_authorized_org_ids())) OR (select public.has_role((select auth.uid()),'super_admin')));
DROP POLICY quick_results_read ON public.quick_score_results;
CREATE POLICY quick_results_read ON public.quick_score_results FOR SELECT TO authenticated USING (assessment_id IN(SELECT a.id FROM public.quick_assessments a WHERE a.organization_id IN(SELECT public.quick_authorized_org_ids())) OR (select public.has_role((select auth.uid()),'super_admin')));
DROP POLICY quick_reports_read ON public.quick_report_records;
CREATE POLICY quick_reports_read ON public.quick_report_records FOR SELECT TO authenticated USING (assessment_id IN(SELECT a.id FROM public.quick_assessments a WHERE a.organization_id IN(SELECT public.quick_authorized_org_ids())) OR (select public.has_role((select auth.uid()),'super_admin')));
DROP POLICY "Read organization orders" ON public.orders;
CREATE POLICY "Read organization orders" ON public.orders FOR SELECT TO authenticated USING (organization_id IN(SELECT public.accessible_org_ids()) OR (select public.has_role((select auth.uid()),'super_admin')));
DROP POLICY "Read organization payments" ON public.payments;
CREATE POLICY "Read organization payments" ON public.payments FOR SELECT TO authenticated USING (organization_id IN(SELECT public.accessible_org_ids()) OR (select public.has_role((select auth.uid()),'super_admin')));
GRANT SELECT ON public.quick_scoring_categories,public.quick_scoring_criteria TO anon;
CREATE POLICY quick_v2_categories_public_read ON public.quick_scoring_categories FOR SELECT TO anon USING (scoring_version='quick-2.0' AND is_active);
CREATE POLICY quick_v2_criteria_public_read ON public.quick_scoring_criteria FOR SELECT TO anon USING (scoring_version='quick-2.0' AND is_active);
CREATE POLICY quick_reports_admin_storage_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='quick-reports' AND (select public.has_role((select auth.uid()),'super_admin')));