-- Verification cleanup only; no permanent schema or permission changes.
-- Locks and trigger restoration are atomic under the migration transaction.
DO $verify$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id='5c2b50aa-fc5b-41ff-8ed8-05f371b16466' AND name='Phase 3 UI verification' AND created_by='18c49292-7654-4361-91fd-4100f23ffdb9') OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id='2e7502cd-decb-4b70-ab25-b30dd687b9e4' AND name='Phase 1 assessment verification' AND created_by='18c49292-7654-4361-91fd-4100f23ffdb9') THEN RAISE EXCEPTION 'Unexpected test organization identity'; END IF;
 IF (SELECT count(*) FROM public.quick_assessments WHERE organization_id='5c2b50aa-fc5b-41ff-8ed8-05f371b16466')<>2 OR EXISTS(SELECT 1 FROM public.quick_assessments WHERE organization_id='5c2b50aa-fc5b-41ff-8ed8-05f371b16466' AND id NOT IN('66ee415c-ea55-4ee7-93ee-322a726ea667','f4fc0e34-52f3-439c-bdae-aa905e15d73d')) OR (SELECT count(*) FROM public.assessments WHERE organization_id='2e7502cd-decb-4b70-ab25-b30dd687b9e4')<>1 OR EXISTS(SELECT 1 FROM public.assessments WHERE organization_id='2e7502cd-decb-4b70-ab25-b30dd687b9e4' AND id<>'b2232b71-5b26-4518-b01e-108bef9f4f63') THEN RAISE EXCEPTION 'Unexpected additional records'; END IF;
END $verify$;
ALTER TABLE public.quick_assessments DISABLE TRIGGER quick_assessment_guard;
ALTER TABLE public.quick_assessment_answers DISABLE TRIGGER quick_answer_guard;
ALTER TABLE public.quick_score_results DISABLE TRIGGER quick_result_guard;
ALTER TABLE public.quick_report_records DISABLE TRIGGER quick_report_guard;
DELETE FROM public.quick_report_records WHERE assessment_id IN('66ee415c-ea55-4ee7-93ee-322a726ea667','f4fc0e34-52f3-439c-bdae-aa905e15d73d');
DELETE FROM public.quick_score_results WHERE assessment_id IN('66ee415c-ea55-4ee7-93ee-322a726ea667','f4fc0e34-52f3-439c-bdae-aa905e15d73d');
DELETE FROM public.quick_assessment_answers WHERE assessment_id IN('66ee415c-ea55-4ee7-93ee-322a726ea667','f4fc0e34-52f3-439c-bdae-aa905e15d73d');
DELETE FROM public.quick_assessments WHERE id IN('66ee415c-ea55-4ee7-93ee-322a726ea667','f4fc0e34-52f3-439c-bdae-aa905e15d73d') AND organization_id='5c2b50aa-fc5b-41ff-8ed8-05f371b16466';
ALTER TABLE public.quick_assessments ENABLE TRIGGER quick_assessment_guard;
ALTER TABLE public.quick_assessment_answers ENABLE TRIGGER quick_answer_guard;
ALTER TABLE public.quick_score_results ENABLE TRIGGER quick_result_guard;
ALTER TABLE public.quick_report_records ENABLE TRIGGER quick_report_guard;
DELETE FROM public.score_results WHERE assessment_id='b2232b71-5b26-4518-b01e-108bef9f4f63' AND organization_id='2e7502cd-decb-4b70-ab25-b30dd687b9e4';
DELETE FROM public.assessment_answers WHERE assessment_id='b2232b71-5b26-4518-b01e-108bef9f4f63' AND organization_id='2e7502cd-decb-4b70-ab25-b30dd687b9e4';
DELETE FROM public.financial_records WHERE assessment_id='b2232b71-5b26-4518-b01e-108bef9f4f63' AND organization_id='2e7502cd-decb-4b70-ab25-b30dd687b9e4';
DELETE FROM public.business_profiles WHERE assessment_id='b2232b71-5b26-4518-b01e-108bef9f4f63' AND organization_id='2e7502cd-decb-4b70-ab25-b30dd687b9e4';
DELETE FROM public.assessments WHERE id='b2232b71-5b26-4518-b01e-108bef9f4f63' AND organization_id='2e7502cd-decb-4b70-ab25-b30dd687b9e4';
DELETE FROM public.organization_members WHERE organization_id IN('5c2b50aa-fc5b-41ff-8ed8-05f371b16466','2e7502cd-decb-4b70-ab25-b30dd687b9e4') AND user_id='18c49292-7654-4361-91fd-4100f23ffdb9';
DELETE FROM public.organizations WHERE id IN('5c2b50aa-fc5b-41ff-8ed8-05f371b16466','2e7502cd-decb-4b70-ab25-b30dd687b9e4') AND created_by='18c49292-7654-4361-91fd-4100f23ffdb9';
DELETE FROM public.audit_logs WHERE actor_id='18c49292-7654-4361-91fd-4100f23ffdb9' AND (entity_id IN('5c2b50aa-fc5b-41ff-8ed8-05f371b16466','2e7502cd-decb-4b70-ab25-b30dd687b9e4','b2232b71-5b26-4518-b01e-108bef9f4f63') OR details->>'organization_id' IN('5c2b50aa-fc5b-41ff-8ed8-05f371b16466','2e7502cd-decb-4b70-ab25-b30dd687b9e4'));
DO $verify$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid IN('public.quick_assessments'::regclass,'public.quick_assessment_answers'::regclass,'public.quick_score_results'::regclass,'public.quick_report_records'::regclass) AND tgname IN('quick_assessment_guard','quick_answer_guard','quick_result_guard','quick_report_guard') AND tgenabled<>'O') THEN RAISE EXCEPTION 'Express completion guards were not restored'; END IF;
END $verify$;