ALTER FUNCTION public.save_assessment_bundle(jsonb) SECURITY DEFINER;
ALTER FUNCTION public.save_assessment_bundle(jsonb) SET search_path=public;
REVOKE INSERT,UPDATE,DELETE ON public.assessments,public.business_profiles,public.financial_records,public.assessment_answers,public.score_results FROM authenticated;
ALTER TABLE public.assessments ADD CONSTRAINT assessment_scoring_version_fk FOREIGN KEY(scoring_version) REFERENCES public.scoring_versions(version) NOT VALID;
ALTER TABLE public.assessments VALIDATE CONSTRAINT assessment_scoring_version_fk;
CREATE INDEX IF NOT EXISTS assessments_scoring_version_idx ON public.assessments(scoring_version);
CREATE OR REPLACE FUNCTION public.guard_last_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF OLD.role='super_admin' AND auth.uid() IS NOT NULL THEN
 PERFORM pg_advisory_xact_lock(381640);
 IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role='super_admin' AND id<>OLD.id) THEN RAISE EXCEPTION 'Cannot remove the last Super Admin'; END IF;
 END IF;RETURN OLD;END $$;
REVOKE EXECUTE ON FUNCTION public.guard_last_admin() FROM public,anon,authenticated;
CREATE TRIGGER guard_last_admin BEFORE DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.guard_last_admin();
CREATE TABLE public.orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL REFERENCES public.organizations(id),service text NOT NULL,amount numeric NOT NULL DEFAULT 0 CHECK(amount>=0),currency text NOT NULL DEFAULT 'MNT',status text NOT NULL DEFAULT 'pending',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read organization orders" ON public.orders FOR SELECT TO authenticated USING (organization_id IN (SELECT public.accessible_org_ids()));
CREATE POLICY "Admin insert orders" ON public.orders FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'super_admin')));
CREATE POLICY "Admin update orders" ON public.orders FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'super_admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'super_admin')));
CREATE POLICY "Admin delete orders" ON public.orders FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'super_admin')));
CREATE INDEX orders_organization_created_idx ON public.orders(organization_id,created_at DESC);
CREATE TABLE public.payments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL REFERENCES public.organizations(id),order_id uuid NOT NULL REFERENCES public.orders(id),amount numeric NOT NULL CHECK(amount>=0),currency text NOT NULL DEFAULT 'MNT',status text NOT NULL DEFAULT 'pending',provider_reference text,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read organization payments" ON public.payments FOR SELECT TO authenticated USING (organization_id IN (SELECT public.accessible_org_ids()));
CREATE POLICY "Admin insert payments" ON public.payments FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'super_admin')));
CREATE POLICY "Admin update payments" ON public.payments FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'super_admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'super_admin')));
CREATE POLICY "Admin delete payments" ON public.payments FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'super_admin')));
CREATE INDEX payments_organization_created_idx ON public.payments(organization_id,created_at DESC);
CREATE INDEX payments_order_idx ON public.payments(order_id);
CREATE OR REPLACE FUNCTION public.validate_payment_org() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.orders WHERE id=NEW.order_id AND organization_id=NEW.organization_id) THEN RAISE EXCEPTION 'Payment organization mismatch'; END IF;RETURN NEW;END $$;
CREATE TRIGGER validate_payment_org BEFORE INSERT OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.validate_payment_org();
CREATE TRIGGER audit_important_change AFTER INSERT OR UPDATE OR DELETE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.audit_important_change();
CREATE TRIGGER audit_important_change AFTER INSERT OR UPDATE OR DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.audit_important_change();