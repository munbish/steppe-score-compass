CREATE OR REPLACE FUNCTION public.quick_guard_child() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; target uuid;
BEGIN
 target:=CASE WHEN TG_OP='DELETE' THEN OLD.assessment_id ELSE NEW.assessment_id END;
 SELECT * INTO a FROM public.quick_assessments WHERE id=target FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Express assessment not found'; END IF;
 IF a.status IN('completed','cancelled') AND (TG_OP='DELETE' OR TG_TABLE_NAME<>'quick_report_records' OR a.scoring_version<>'quick-2.0') THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id,NEW.assessment_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.assessment_id,OLD.created_at) THEN RAISE EXCEPTION 'Express child identity is immutable'; END IF;
 IF TG_TABLE_NAME='quick_assessment_answers' AND TG_OP='UPDATE' THEN
  IF (NEW.criterion_id,NEW.scoring_version) IS DISTINCT FROM (OLD.criterion_id,OLD.scoring_version) THEN RAISE EXCEPTION 'Express answer identity is immutable'; END IF;
 END IF;
 IF TG_TABLE_NAME='quick_report_records' AND TG_OP<>'DELETE' THEN
  IF NEW.user_id IS DISTINCT FROM a.user_id OR NEW.report_version IS DISTINCT FROM a.scoring_version THEN RAISE EXCEPTION 'Report ownership or version mismatch'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE NEW.updated_at:=now(); RETURN NEW; END IF;
END $function$;