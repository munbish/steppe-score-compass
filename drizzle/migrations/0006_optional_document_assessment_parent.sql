CREATE OR REPLACE FUNCTION public.validate_assessment_org() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN
 IF TG_TABLE_NAME='uploaded_documents' AND NEW.assessment_id IS NULL THEN RETURN NEW; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.assessments WHERE id=NEW.assessment_id AND organization_id=NEW.organization_id) THEN RAISE EXCEPTION 'Assessment organization mismatch'; END IF;
 RETURN NEW; END $$;