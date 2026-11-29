ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'staff';

CREATE OR REPLACE FUNCTION public.accessible_org_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT o.id FROM public.organizations o WHERE public.has_role(auth.uid(),'super_admin')
 OR (public.has_role(auth.uid(),'consultant') AND o.consultant_id=auth.uid())
 OR (NOT public.has_role(auth.uid(),'consultant') AND EXISTS (
 SELECT 1 FROM public.organization_members m WHERE m.organization_id=o.id AND m.user_id=auth.uid()
 AND (public.has_role(auth.uid(),'business_owner') OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.role::text='staff'))))
$$;
CREATE OR REPLACE FUNCTION public.editable_org_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT o.id FROM public.organizations o WHERE public.has_role(auth.uid(),'super_admin')
 OR (public.has_role(auth.uid(),'consultant') AND o.consultant_id=auth.uid())
 OR (NOT public.has_role(auth.uid(),'consultant') AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.role::text='staff')
 AND public.has_role(auth.uid(),'business_owner') AND EXISTS (SELECT 1 FROM public.organization_members m WHERE m.organization_id=o.id AND m.user_id=auth.uid() AND m.member_role='owner'))
$$;
REVOKE EXECUTE ON FUNCTION public.editable_org_ids() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.editable_org_ids() TO authenticated,service_role;

ALTER POLICY "Read accessible orgs" ON public.organizations USING (id IN (SELECT public.accessible_org_ids()));
ALTER POLICY "Create orgs" ON public.organizations WITH CHECK (created_by=(SELECT auth.uid()) AND ((SELECT public.has_role((SELECT auth.uid()),'super_admin')) OR ((SELECT public.has_role((SELECT auth.uid()),'business_owner')) AND NOT (SELECT public.has_role((SELECT auth.uid()),'consultant')) AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=(SELECT auth.uid()) AND r.role::text='staff'))));
ALTER POLICY "Update accessible orgs" ON public.organizations USING (id IN (SELECT public.editable_org_ids())) WITH CHECK (id IN (SELECT public.editable_org_ids()));
CREATE OR REPLACE FUNCTION public.guard_organization_identity() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' AND NEW.consultant_id IS NOT NULL AND NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Only Super Admin can assign a consultant'; END IF;
 IF TG_OP='UPDATE' THEN
 IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN RAISE EXCEPTION 'Organization creator is immutable'; END IF;
 IF NEW.consultant_id IS DISTINCT FROM OLD.consultant_id AND NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Only Super Admin can assign a consultant'; END IF;
 END IF;
 IF NEW.consultant_id IS NOT NULL AND NOT public.has_role(NEW.consultant_id,'consultant') THEN RAISE EXCEPTION 'Assigned user must be a consultant'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_organization_identity BEFORE INSERT OR UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.guard_organization_identity();
ALTER TABLE public.organization_members ADD CONSTRAINT member_role_allowed CHECK (member_role IN ('owner','staff')) NOT VALID;
ALTER TABLE public.organization_members VALIDATE CONSTRAINT member_role_allowed;

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['assessments','assessment_answers','business_profiles','financial_records','score_results','recommendations','uploaded_documents'] LOOP
 EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (organization_id IN (SELECT public.editable_org_ids()))','Insert '||t,t);
 EXECUTE format('ALTER POLICY %I ON public.%I USING (organization_id IN (SELECT public.editable_org_ids())) WITH CHECK (organization_id IN (SELECT public.editable_org_ids()))','Update '||t,t);
 EXECUTE format('ALTER POLICY %I ON public.%I USING (organization_id IN (SELECT public.editable_org_ids()))','Delete '||t,t);
 END LOOP;
END $$;
ALTER POLICY "Staff read versions" ON public.scoring_versions USING ((SELECT public.is_staff()));

DO $$ DECLARE t text; c text; cond text; BEGIN
 FOREACH t IN ARRAY ARRAY['crm_leads','consulting_projects'] LOOP
 cond := CASE WHEN t='crm_leads' THEN '((SELECT public.has_role((SELECT auth.uid()),''super_admin'')) OR ((SELECT public.has_role((SELECT auth.uid()),''consultant'')) AND organization_id IN (SELECT public.accessible_org_ids())))' ELSE '((SELECT public.has_role((SELECT auth.uid()),''super_admin'')) OR ((SELECT public.has_role((SELECT auth.uid()),''consultant'')) AND organization_id IN (SELECT public.accessible_org_ids())))' END;
 FOREACH c IN ARRAY ARRAY['read','insert','update','delete'] LOOP
 EXECUTE format('ALTER POLICY %I ON public.%I %s','Staff '||c||' '||t,t,CASE c WHEN 'insert' THEN 'WITH CHECK ('||cond||')' WHEN 'update' THEN 'USING ('||cond||') WITH CHECK ('||cond||')' ELSE 'USING ('||cond||')' END);
 END LOOP; END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.guard_assessment_identity() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.scoring_version <> '1.0' THEN RAISE EXCEPTION 'Unsupported methodology version'; END IF;
 IF TG_OP='UPDATE' AND (NEW.organization_id IS DISTINCT FROM OLD.organization_id OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.scoring_version IS DISTINCT FROM OLD.scoring_version) THEN RAISE EXCEPTION 'Assessment identity is immutable'; END IF;
 IF TG_OP='INSERT' AND NEW.created_by IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Assessment creator mismatch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_assessment_identity BEFORE INSERT OR UPDATE ON public.assessments FOR EACH ROW EXECUTE FUNCTION public.guard_assessment_identity();
CREATE OR REPLACE FUNCTION public.guard_document_path() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF split_part(NEW.storage_path,'/',1)<>NEW.organization_id::text THEN RAISE EXCEPTION 'Document organization mismatch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_document_path BEFORE INSERT OR UPDATE ON public.uploaded_documents FOR EACH ROW EXECUTE FUNCTION public.guard_document_path();

CREATE OR REPLACE FUNCTION public.audit_important_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE row_data jsonb;
BEGIN
 row_data:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
 INSERT INTO public.audit_logs(actor_id,action,entity,entity_id,details) VALUES(auth.uid(),lower(TG_OP),TG_TABLE_NAME,coalesce(row_data->>'id',row_data->>'assessment_id'),jsonb_build_object('organization_id',row_data->>'organization_id'));
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.audit_important_change() FROM public,anon,authenticated;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['organizations','organization_members','user_roles','profiles','assessments','uploaded_documents'] LOOP
 EXECUTE format('CREATE TRIGGER audit_important_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_important_change()',t);
 END LOOP;
END $$;
REVOKE INSERT ON public.audit_logs FROM authenticated;

CREATE POLICY "Read own organization files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.accessible_org_ids() id));
CREATE POLICY "Upload own organization files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.editable_org_ids() id));
CREATE POLICY "Update own organization files" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.editable_org_ids() id)) WITH CHECK (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.editable_org_ids() id));
CREATE POLICY "Delete own organization files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='organization-documents' AND split_part(name,'/',1) IN (SELECT id::text FROM public.editable_org_ids() id));
