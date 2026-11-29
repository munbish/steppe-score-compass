DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
 EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM anon',t.tablename);
 EXECUTE format('REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.%I FROM PUBLIC, authenticated',t.tablename);
 END LOOP;
END $$;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs,public.recommendations FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.audit_logs,public.recommendations TO authenticated;
DROP POLICY IF EXISTS "Write own audit" ON public.audit_logs;
DROP POLICY IF EXISTS "Insert recommendations" ON public.recommendations;
DROP POLICY IF EXISTS "Update recommendations" ON public.recommendations;
DROP POLICY IF EXISTS "Delete recommendations" ON public.recommendations;
REVOKE EXECUTE ON FUNCTION public.add_creator_membership(),public.handle_new_user(),public.guard_assessment_identity(),public.guard_document_path(),public.guard_organization_identity(),public.validate_answer_value(),public.validate_payment_org(),public.validate_assessment_org() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.can_access_crm_lead(_organization_id uuid,_project_owner uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT (SELECT public.has_role((SELECT auth.uid()),'super_admin')) OR
 ((SELECT public.has_role((SELECT auth.uid()),'consultant')) AND
 ((_organization_id IS NULL AND (_project_owner IS NULL OR _project_owner=(SELECT auth.uid()))) OR
 (_organization_id IN (SELECT public.accessible_org_ids()))))
$$;
REVOKE EXECUTE ON FUNCTION public.can_access_crm_lead(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_access_crm_lead(uuid,uuid) TO authenticated,service_role;
DROP POLICY "Staff read crm_leads" ON public.crm_leads;
DROP POLICY "Staff insert crm_leads" ON public.crm_leads;
DROP POLICY "Staff update crm_leads" ON public.crm_leads;
DROP POLICY "Staff delete crm_leads" ON public.crm_leads;
CREATE POLICY "Authorized read crm leads" ON public.crm_leads FOR SELECT TO authenticated USING(public.can_access_crm_lead(organization_id,project_owner));
CREATE POLICY "Authorized insert crm leads" ON public.crm_leads FOR INSERT TO authenticated WITH CHECK(public.can_access_crm_lead(organization_id,project_owner));
CREATE POLICY "Authorized update crm leads" ON public.crm_leads FOR UPDATE TO authenticated USING(public.can_access_crm_lead(organization_id,project_owner)) WITH CHECK(public.can_access_crm_lead(organization_id,project_owner));
CREATE POLICY "Authorized delete crm leads" ON public.crm_leads FOR DELETE TO authenticated USING(public.can_access_crm_lead(organization_id,project_owner));
CREATE FUNCTION public.guard_crm_lead_owner() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'super_admin') THEN
 IF TG_OP='INSERT' AND NEW.project_owner IS NOT NULL AND NEW.project_owner<>auth.uid() THEN RAISE EXCEPTION 'Cannot assign another consultant'; END IF;
 IF TG_OP='UPDATE' AND NEW.project_owner IS DISTINCT FROM OLD.project_owner AND NOT(OLD.project_owner IS NULL AND NEW.project_owner=auth.uid()) THEN RAISE EXCEPTION 'Only administrator can reassign or release leads'; END IF;
 END IF; RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.guard_crm_lead_owner() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_crm_lead_owner BEFORE INSERT OR UPDATE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.guard_crm_lead_owner();
CREATE INDEX IF NOT EXISTS crm_leads_project_owner_idx ON public.crm_leads(project_owner);
CREATE INDEX IF NOT EXISTS consulting_projects_lead_id_idx ON public.consulting_projects(lead_id);
CREATE FUNCTION public.can_access_consulting_project(_organization_id uuid,_lead_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT (SELECT public.has_role((SELECT auth.uid()),'super_admin')) OR
 ((SELECT public.has_role((SELECT auth.uid()),'consultant')) AND
 CASE WHEN _lead_id IS NOT NULL THEN EXISTS(SELECT 1 FROM public.crm_leads l WHERE l.id=_lead_id AND l.organization_id IS NOT DISTINCT FROM _organization_id)
 ELSE _organization_id IN(SELECT public.accessible_org_ids()) END)
$$;
REVOKE EXECUTE ON FUNCTION public.can_access_consulting_project(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_access_consulting_project(uuid,uuid) TO authenticated,service_role;
DROP POLICY "Staff read consulting_projects" ON public.consulting_projects;
DROP POLICY "Staff insert consulting_projects" ON public.consulting_projects;
DROP POLICY "Staff update consulting_projects" ON public.consulting_projects;
DROP POLICY "Staff delete consulting_projects" ON public.consulting_projects;
CREATE POLICY "Authorized read consulting projects" ON public.consulting_projects FOR SELECT TO authenticated USING(public.can_access_consulting_project(organization_id,lead_id));
CREATE POLICY "Authorized insert consulting projects" ON public.consulting_projects FOR INSERT TO authenticated WITH CHECK(public.can_access_consulting_project(organization_id,lead_id));
CREATE POLICY "Authorized update consulting projects" ON public.consulting_projects FOR UPDATE TO authenticated USING(public.can_access_consulting_project(organization_id,lead_id)) WITH CHECK(public.can_access_consulting_project(organization_id,lead_id));
CREATE POLICY "Authorized delete consulting projects" ON public.consulting_projects FOR DELETE TO authenticated USING(public.can_access_consulting_project(organization_id,lead_id));

ALTER TABLE public.profiles ADD COLUMN work_email text;
CREATE FUNCTION public.get_organization_contacts(_organization_id uuid) RETURNS TABLE(user_id uuid,display_name text,work_email text,membership_role text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR _organization_id NOT IN(SELECT public.managed_org_ids()) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT p.id,p.display_name,p.work_email,m.member_role FROM public.organization_members m JOIN public.profiles p ON p.id=m.user_id WHERE m.organization_id=_organization_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.get_organization_contacts(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_organization_contacts(uuid) TO authenticated,service_role;
COMMENT ON FUNCTION public.get_organization_contacts(uuid) IS 'Minimal directory for organization owners, assigned consultants and administrators. No personal email fallback; staff has no directory access.';