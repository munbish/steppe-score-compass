ALTER TABLE public.quick_scoring_criteria DROP CONSTRAINT quick_scoring_criteria_scoring_guidance_check;
ALTER TABLE public.quick_scoring_criteria ADD CONSTRAINT quick_scoring_criteria_scoring_guidance_check CHECK (jsonb_typeof(scoring_guidance)='object' AND ((scoring_version IN ('quick-2.0','quick-2.1') AND ((criterion_code='Q01' AND scoring_guidance->>'unscored'='true' AND scoring_guidance ? 'options') OR (criterion_code<>'Q01' AND scoring_guidance ?& ARRAY['0','1','2','3']))) OR (scoring_version NOT IN ('quick-2.0','quick-2.1') AND scoring_guidance ?& ARRAY['0','1','2','3','4'])));

INSERT INTO public.quick_scoring_categories(scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order) VALUES
('quick-2.1','financial_management','Санхүүгийн удирдлага','Financial Management','Орлого, зарлага, ашиг ба мөнгөн урсгалын удирдлага',21.428571,3,1),
('quick-2.1','food_cost_inventory','Хүнсний өртөг ба нөөц','Food Cost & Inventory','Орцын өртөг, нөөц ба хаягдлын хяналт',21.428571,3,2),
('quick-2.1','operations_safety','Үйл ажиллагаа ба хүнсний аюулгүй байдал','Operations & Food Safety','Стандарт, зааварчилгаа ба эрүүл ахуйн хяналт',14.285714,2,3),
('quick-2.1','human_resources','Хүний нөөц','Human Resources','Үүрэг, хариуцлага, сургалт ба гүйцэтгэл',14.285714,2,4),
('quick-2.1','customer_marketing','Хэрэглэгчийн үйлчилгээ ба маркетинг','Customer Service & Marketing','Сэтгэл ханамж, борлуулалт ба маркетинг',21.428571,3,5),
('quick-2.1','strategy','Бизнесийн удирдлага ба стратеги','Business Management & Strategy','Зорилго, KPI ба хөгжлийн төлөвлөгөө',7.142859,1,6);

INSERT INTO public.quick_scoring_criteria(scoring_version,criterion_code,category_id,question_mn,explanation_mn,scoring_guidance,display_order)
SELECT 'quick-2.1',x.code,c.id,x.question,x.explanation,x.guidance::jsonb,x.display_order
FROM (VALUES
('Q01','financial_management','Танай байгууллага ямар төрлийн хоол үйлдвэрлэл, үйлчилгээ эрхэлдэг вэ?','Өөрийн үйл ажиллагаанд тохирох нэг төрлийг сонгоно уу.','{"unscored":true,"options":[{"code":"restaurant_cafe","label":"Ресторан / кафе"},{"code":"catering_canteen","label":"Катеринг / нийтийн хоол"},{"code":"food_production","label":"Хүнсний үйлдвэрлэл"},{"code":"fast_food_delivery","label":"Түргэн хоол / хүргэлт"},{"code":"hotel_resort","label":"Зочид буудал / амралтын газар"},{"code":"other","label":"Бусад"}]}',1),
('Q02','financial_management','Танай байгууллагын орлого, зарлага тогтмол бүртгэгддэг үү?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Огт бүртгэдэггүй","1":"Заримдаа бүртгэдэг","2":"Сар бүр тогтмол бүртгэдэг","3":"Тогтмол бүртгэж, тайлан шинжилгээ хийдэг"}',2),
('Q03','financial_management','Бизнесийнхээ бодит ашиг, алдагдлыг сар бүр тооцдог уу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Тооцдоггүй","1":"Заримдаа тооцдог","2":"Сар бүр тооцдог","3":"Тогтмол тооцож, ашигт ажиллагаагаа хянадаг"}',3),
('Q04','financial_management','Мөнгөн урсгал болон төлбөрийн чадвараа тогтмол хянадаг уу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Хянадаггүй","1":"Шаардлагатай үед хянадаг","2":"Сар бүр хянадаг","3":"Тогтмол төлөвлөж, урьдчилан хянадаг"}',4),
('Q05','food_cost_inventory','Хоол, бүтээгдэхүүн тус бүрийн орцын өртгийг тооцдог уу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Тооцдоггүй","1":"Зарим бүтээгдэхүүн дээр тооцдог","2":"Гол бүтээгдэхүүн бүр дээр тооцдог","3":"Тогтмол шинэчилж, өртөг болон ашгийг хянадаг"}',5),
('Q06','food_cost_inventory','Түүхий эд, хүнсний материалын нөөцийн бүртгэлтэй юу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Бүртгэл байхгүй","1":"Гараар хааяа бүртгэдэг","2":"Тогтмол бүртгэдэг","3":"Орлого, зарлага, үлдэгдлийг системтэй хянадаг"}',6),
('Q07','food_cost_inventory','Хүнсний хаягдал болон түүхий эдийн илүүдэл зарцуулалтыг хянадаг уу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Хянадаггүй","1":"Заримдаа ажигладаг","2":"Тогтмол бүртгэдэг","3":"Шалтгааныг шинжилж, бууруулах арга хэмжээ авдаг"}',7),
('Q08','operations_safety','Үйл ажиллагааны стандарт, ажлын зааварчилгаатай юу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Байхгүй","1":"Зарим заавар байдаг","2":"Үндсэн стандарт, журамтай","3":"Баримтжуулсан стандарттай, тогтмол хэрэгжүүлж хянадаг"}',8),
('Q09','operations_safety','Хүнсний аюулгүй байдал, эрүүл ахуйн хяналтыг хэрхэн хэрэгжүүлдэг вэ?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Тогтмол хяналт байхгүй","1":"Зарим үед хяналт хийдэг","2":"Өдөр тутам үндсэн хяналт хийдэг","3":"Баримтжуулсан хяналт, бүртгэлтэй системээр ажилладаг"}',9),
('Q10','human_resources','Ажилтнуудын үүрэг, хариуцлага тодорхой байдаг уу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Тодорхой биш","1":"Зарим ажилтны үүрэг тодорхой","2":"Ихэнх ажилтны үүрэг тодорхой","3":"Албан тушаалын тодорхойлолт, хариуцлагын тогтолцоотой"}',10),
('Q11','human_resources','Ажилтнуудын сургалт, ур чадвар, ажлын гүйцэтгэлийг үнэлдэг үү?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Үнэлдэггүй","1":"Заримдаа үнэлдэг","2":"Тогтмол сургалт, үнэлгээ хийдэг","3":"Сургалт, KPI, гүйцэтгэлийн үнэлгээний системтэй"}',11),
('Q12','customer_marketing','Хэрэглэгчийн сэтгэл ханамж, санал гомдлыг бүртгэж ажилладаг уу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Бүртгэдэггүй","1":"Аман байдлаар хүлээн авдаг","2":"Тогтмол бүртгэж шийдвэрлэдэг","3":"Үр дүнг шинжилж, үйлчилгээний чанарыг сайжруулдаг"}',12),
('Q13','customer_marketing','Танай бизнес борлуулалт, маркетингийн төлөвлөгөөтэй юу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Төлөвлөгөө байхгүй","1":"Заримдаа маркетинг хийдэг","2":"Сар, улирлын төлөвлөгөөтэй","3":"Төлөвлөгөө, төсөв, үр дүнгийн хэмжүүртэй"}',13),
('Q14','customer_marketing','Борлуулалт болон давтан худалдан авалтыг тогтмол хэмждэг үү?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Хэмждэггүй","1":"Зөвхөн нийт борлуулалтаа хардаг","2":"Тогтмол үзүүлэлтүүдийг хэмждэг","3":"Борлуулалт, хэрэглэгчийн сегмент, давтан худалдан авалтыг шинжилдэг"}',14),
('Q15','strategy','Танай бизнес 3–6 сарын хөгжлийн зорилго, KPI, төлөвлөгөөтэй юу?','Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.','{"0":"Төлөвлөгөө байхгүй","1":"Ерөнхий зорилготой","2":"Тодорхой зорилго, төлөвлөгөөтэй","3":"KPI, хариуцагч, хугацаа, үр дүнгийн хяналттай"}',15)
) AS x(code,category_code,question,explanation,guidance,display_order)
JOIN public.quick_scoring_categories c ON c.scoring_version='quick-2.1' AND c.category_code=x.category_code;

CREATE OR REPLACE FUNCTION public.quick_v2_maturity_level(_score numeric) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $function$
 SELECT CASE WHEN _score IS NULL OR _score<0 OR _score>100 THEN NULL WHEN _score<=39 THEN 'QUICK_BASE' WHEN _score<=59 THEN 'QUICK_DEVELOPING' WHEN _score<=79 THEN 'QUICK_STABLE' ELSE 'QUICK_SYSTEMATIC' END
$function$;

CREATE OR REPLACE FUNCTION public.quick_assert_version(_version text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE universal boolean:=_version LIKE 'universal-%';
BEGIN
 IF _version IN ('quick-2.0','quick-2.1') THEN
  IF (SELECT count(*) FROM public.quick_scoring_categories WHERE scoring_version=_version)<>6
   OR (SELECT sum(weight) FROM public.quick_scoring_categories WHERE scoring_version=_version) IS DISTINCT FROM 100::numeric
   OR (SELECT count(*) FROM public.quick_scoring_criteria WHERE scoring_version=_version)<>15
   OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria WHERE scoring_version=_version AND NOT is_active)
   OR EXISTS(SELECT 1 FROM public.quick_scoring_categories c LEFT JOIN (VALUES('financial_management',21.428571::numeric,3,1),('food_cost_inventory',21.428571::numeric,3,2),('operations_safety',14.285714::numeric,2,3),('human_resources',14.285714::numeric,2,4),('customer_marketing',21.428571::numeric,3,5),('strategy',7.142859::numeric,1,6)) v(code,weight,n,display_order) ON v.code=c.category_code WHERE c.scoring_version=_version AND (NOT c.is_active OR v.code IS NULL OR c.weight<>v.weight OR c.expected_criteria<>v.n OR c.display_order<>v.display_order))
   OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria q WHERE q.scoring_version=_version AND (q.criterion_code<>'Q'||lpad(q.display_order::text,2,'0') OR q.display_order NOT BETWEEN 1 AND 15))
   OR (SELECT count(*) FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version=_version AND c.category_code='financial_management')<>4
   OR NOT EXISTS(SELECT 1 FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version=_version AND q.criterion_code='Q01' AND c.category_code='financial_management' AND q.scoring_guidance->>'unscored'='true')
  THEN RAISE EXCEPTION 'Quick Score methodology is not ready'; END IF;
  RETURN;
 END IF;
 IF (SELECT count(*) FROM public.quick_scoring_categories WHERE scoring_version=_version)<>8
  OR (SELECT sum(weight) FROM public.quick_scoring_categories WHERE scoring_version=_version) IS DISTINCT FROM 100::numeric
  OR (SELECT count(*) FROM public.quick_scoring_criteria WHERE scoring_version=_version)<>30
  OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria WHERE scoring_version=_version AND NOT is_active)
  OR EXISTS(SELECT 1 FROM public.quick_scoring_categories c LEFT JOIN (
   SELECT * FROM (VALUES('legal_safety',15,4,1),('product_menu',15,4,2),('operations',15,4,3),('finance',15,4,4),('sales_marketing',10,4,5),('customer',10,4,6),('hr',10,3,7),('management_technology',10,3,8)) x(code,weight,n,display_order) WHERE NOT universal
   UNION ALL
   SELECT * FROM (VALUES('legal_safety',15,4,1),('product_service',15,4,2),('operations_process',15,4,3),('finance',15,4,4),('sales_marketing',10,4,5),('customer_experience',10,4,6),('hr_culture',10,3,7),('management_growth',10,3,8)) x(code,weight,n,display_order) WHERE universal
  ) v ON v.code=c.category_code WHERE c.scoring_version=_version AND (NOT c.is_active OR v.code IS NULL OR c.weight<>v.weight OR c.expected_criteria<>v.n OR c.display_order<>v.display_order OR (SELECT count(*) FROM public.quick_scoring_criteria q WHERE q.category_id=c.id AND q.is_active)<>c.expected_criteria))
 THEN RAISE EXCEPTION 'Express methodology is not ready: exactly eight categories and 30 approved criteria are required'; END IF;
 IF universal AND EXISTS(SELECT 1 FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version=_version AND (q.criterion_code<>'Q'||lpad(q.display_order::text,2,'0') OR q.display_order NOT BETWEEN CASE c.display_order WHEN 1 THEN 1 WHEN 2 THEN 5 WHEN 3 THEN 9 WHEN 4 THEN 13 WHEN 5 THEN 17 WHEN 6 THEN 21 WHEN 7 THEN 25 ELSE 28 END AND CASE c.display_order WHEN 1 THEN 4 WHEN 2 THEN 8 WHEN 3 THEN 12 WHEN 4 THEN 16 WHEN 5 THEN 20 WHEN 6 THEN 24 WHEN 7 THEN 27 ELSE 30 END)) THEN RAISE EXCEPTION 'Universal criteria must be Q01-Q30 in their approved categories'; END IF;
END $function$;

ALTER TABLE public.quick_assessments DROP CONSTRAINT quick_v2_business_type_check;
ALTER TABLE public.quick_assessments ADD CONSTRAINT quick_v2_business_type_check CHECK (scoring_version NOT IN ('quick-2.0','quick-2.1') OR business_type=ANY(ARRAY['restaurant_cafe','catering_canteen','food_production','fast_food_delivery','hotel_resort','other']));
ALTER TABLE public.quick_assessments DROP CONSTRAINT quick_assessment_ownership_shape;
ALTER TABLE public.quick_assessments ADD CONSTRAINT quick_assessment_ownership_shape CHECK ((scoring_version IN ('quick-2.0','quick-2.1') AND user_id IS NULL AND organization_id IS NULL) OR (scoring_version NOT IN ('quick-2.0','quick-2.1') AND user_id IS NOT NULL AND organization_id IS NOT NULL));
ALTER TABLE public.quick_assessments DROP CONSTRAINT quick_v2_resume_shape;
ALTER TABLE public.quick_assessments ADD CONSTRAINT quick_v2_resume_shape CHECK (scoring_version NOT IN ('quick-2.0','quick-2.1') OR (resume_token_hash~'^[0-9a-f]{64}$' AND resume_expires_at IS NOT NULL));
ALTER TABLE public.quick_report_records DROP CONSTRAINT quick_report_records_user_shape;
ALTER TABLE public.quick_report_records ADD CONSTRAINT quick_report_records_user_shape CHECK ((report_version IN ('quick-2.0','quick-2.1') AND user_id IS NULL) OR (report_version NOT IN ('quick-2.0','quick-2.1') AND user_id IS NOT NULL));
ALTER TABLE public.quick_report_records DROP CONSTRAINT quick_reports_historical_locked;
ALTER TABLE public.quick_report_records ADD CONSTRAINT quick_reports_historical_locked CHECK (report_version IN ('quick-2.0','quick-2.1') OR (report_status='locked' AND report_storage_path IS NULL AND generated_at IS NULL));
ALTER TABLE public.quick_report_records DROP CONSTRAINT quick_v2_report_storage_check;
ALTER TABLE public.quick_report_records ADD CONSTRAINT quick_v2_report_storage_check CHECK (report_version NOT IN ('quick-2.0','quick-2.1') OR ((report_status='generated' AND report_storage_path IS NOT NULL AND generated_at IS NOT NULL) OR (report_status<>'generated' AND report_storage_path IS NULL)));

CREATE INDEX quick_assessments_v21_customer_email_idx ON public.quick_assessments(customer_email) WHERE scoring_version='quick-2.1';
CREATE INDEX quick_assessments_v21_status_idx ON public.quick_assessments(status,payment_status,created_at DESC) WHERE scoring_version='quick-2.1';

CREATE OR REPLACE FUNCTION public.quick_guard_assessment() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Express assessments cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.organization_id,NEW.user_id,NEW.scoring_version,NEW.started_at,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.organization_id,OLD.user_id,OLD.scoring_version,OLD.started_at,OLD.created_at) THEN RAISE EXCEPTION 'Express identity is immutable'; END IF;
  IF OLD.status IN('completed','cancelled') AND (OLD.scoring_version NOT IN ('quick-2.0','quick-2.1') OR (to_jsonb(NEW)-ARRAY['payment_status','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['payment_status','updated_at'])) THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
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
 IF a.status IN('completed','cancelled') AND (TG_OP='DELETE' OR TG_TABLE_NAME<>'quick_report_records' OR a.scoring_version NOT IN ('quick-2.0','quick-2.1')) THEN RAISE EXCEPTION 'Finished Express assessments are immutable'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id,NEW.assessment_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.assessment_id,OLD.created_at) THEN RAISE EXCEPTION 'Express child identity is immutable'; END IF;
 IF TG_TABLE_NAME='quick_assessment_answers' AND TG_OP='UPDATE' THEN
  IF (NEW.criterion_id,NEW.scoring_version) IS DISTINCT FROM (OLD.criterion_id,OLD.scoring_version) THEN RAISE EXCEPTION 'Express answer identity is immutable'; END IF;
 END IF;
 IF TG_TABLE_NAME='quick_report_records' AND TG_OP<>'DELETE' THEN
  IF NEW.user_id IS DISTINCT FROM a.user_id OR NEW.report_version IS DISTINCT FROM a.scoring_version THEN RAISE EXCEPTION 'Report ownership or version mismatch'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE NEW.updated_at:=now(); RETURN NEW; END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.create_quick_public_assessment(_token_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE aid uuid; weights jsonb;
BEGIN
 IF _token_hash IS NULL OR _token_hash!~'^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid resume token'; END IF;
 SELECT category_weights INTO weights FROM public.quick_product_settings WHERE id=true;
 IF weights IS NULL OR (SELECT sum((value::text)::numeric) FROM jsonb_each(weights)) IS DISTINCT FROM 100::numeric THEN RAISE EXCEPTION 'Quick Score weights are not configured'; END IF;
 INSERT INTO public.quick_assessments(user_id,organization_id,business_type,business_name,scoring_version,status,current_question,language,resume_token_hash,resume_expires_at,scoring_config) VALUES(NULL,NULL,'other','Шинэ бизнесийн үнэлгээ','quick-2.1','draft',1,'mn',_token_hash,now()+interval '30 days',weights) RETURNING id INTO aid;
 RETURN aid;
END $function$;

CREATE OR REPLACE FUNCTION public.save_quick_public_answer(_payload jsonb) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; q public.quick_scoring_criteria; aid uuid:=(_payload->>'id')::uuid; code text:=_payload->>'question_code'; score integer; option_code text; next_question integer;
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=aid AND scoring_version IN ('quick-2.0','quick-2.1') AND resume_token_hash=_payload->>'token_hash' AND resume_expires_at>now() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Assessment not found or resume link expired' USING ERRCODE='42501'; END IF;
 IF a.status IN('completed','cancelled') THEN RAISE EXCEPTION 'Finished assessment is immutable'; END IF;
 SELECT * INTO q FROM public.quick_scoring_criteria WHERE scoring_version=a.scoring_version AND criterion_code=code AND is_active;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown question'; END IF;
 next_question:=coalesce((_payload->>'current_question')::integer,a.current_question);
 IF next_question NOT BETWEEN 1 AND 15 THEN RAISE EXCEPTION 'Invalid question position'; END IF;
 IF code='Q01' THEN
  option_code:=_payload->>'answer_option';
  IF option_code NOT IN('restaurant_cafe','catering_canteen','food_production','fast_food_delivery','hotel_resort','other') THEN RAISE EXCEPTION 'Select a business type'; END IF;
  INSERT INTO public.quick_assessment_answers(assessment_id,criterion_id,scoring_version,answer_score,answer_option) VALUES(aid,q.id,a.scoring_version,0,option_code) ON CONFLICT(assessment_id,criterion_id) DO UPDATE SET answer_score=0,answer_option=excluded.answer_option,answered_at=now(),updated_at=now();
  UPDATE public.quick_assessments SET business_type=option_code,current_question=next_question,status='in_progress' WHERE id=aid;
 ELSE
  score:=(_payload->>'answer_score')::integer;
  IF score NOT BETWEEN 0 AND 3 THEN RAISE EXCEPTION 'Answer must be an integer from 0 to 3'; END IF;
  INSERT INTO public.quick_assessment_answers(assessment_id,criterion_id,scoring_version,answer_score,answer_option) VALUES(aid,q.id,a.scoring_version,score,NULL) ON CONFLICT(assessment_id,criterion_id) DO UPDATE SET answer_score=excluded.answer_score,answer_option=NULL,answered_at=now(),updated_at=now();
  UPDATE public.quick_assessments SET current_question=next_question,status='in_progress' WHERE id=aid;
 END IF;
 RETURN next_question;
END $function$;

CREATE OR REPLACE FUNCTION public.complete_quick_public_assessment(_payload jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; aid uuid:=(_payload->>'id')::uuid; oid uuid; raw numeric; total numeric; cats jsonb; price numeric;
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=aid AND scoring_version IN ('quick-2.0','quick-2.1') AND resume_token_hash=_payload->>'token_hash' AND resume_expires_at>now() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Assessment not found or resume link expired' USING ERRCODE='42501'; END IF;
 IF a.status='completed' THEN SELECT id INTO oid FROM public.orders WHERE quick_assessment_id=aid; RETURN oid; END IF;
 IF a.status<>'in_progress' OR length(trim(_payload->>'customer_name'))<2 OR length(trim(_payload->>'business_name'))<2 OR _payload->>'customer_email'!~*'^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR coalesce(_payload->>'privacy_accepted','false')::boolean IS NOT TRUE OR coalesce(_payload->>'report_accepted','false')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'Complete customer information and consent are required'; END IF;
 IF (SELECT count(*) FROM public.quick_assessment_answers WHERE assessment_id=aid)<>15 OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria q LEFT JOIN public.quick_assessment_answers v ON v.criterion_id=q.id AND v.assessment_id=aid WHERE q.scoring_version=a.scoring_version AND q.criterion_code<>'Q01' AND (v.id IS NULL OR v.answer_score NOT BETWEEN 0 AND 3)) THEN RAISE EXCEPTION 'All 15 answers are required'; END IF;
 SELECT sum(v.answer_score) INTO raw FROM public.quick_assessment_answers v JOIN public.quick_scoring_criteria q ON q.id=v.criterion_id WHERE v.assessment_id=aid AND q.criterion_code<>'Q01';
 total:=round(raw/42*100);
 SELECT jsonb_object_agg(x.category_code,jsonb_build_object('percent',x.percent,'weight',x.weight,'weighted_score',x.percent*x.weight/100,'criteria_count',x.n,'raw_score',x.raw_score,'max_score',x.n*3,'question_codes',x.codes)) INTO cats
 FROM (SELECT c.category_code,coalesce((a.scoring_config->>c.category_code)::numeric,c.weight) weight,count(v.id) n,sum(v.answer_score) raw_score,round(sum(v.answer_score)::numeric/(count(v.id)*3)*100,2) percent,jsonb_agg(q.criterion_code ORDER BY q.display_order) codes FROM public.quick_scoring_categories c JOIN public.quick_scoring_criteria q ON q.category_id=c.id AND q.criterion_code<>'Q01' JOIN public.quick_assessment_answers v ON v.criterion_id=q.id AND v.assessment_id=aid WHERE c.scoring_version=a.scoring_version GROUP BY c.id) x;
 INSERT INTO public.quick_score_results(assessment_id,total_score,maturity_level,category_scores,calculation_version) VALUES(aid,total,CASE WHEN a.scoring_version='quick-2.1' THEN public.quick_v2_maturity_level(total) ELSE public.quick_maturity_level(total) END,cats,a.scoring_version);
 UPDATE public.quick_assessments SET customer_name=trim(_payload->>'customer_name'),business_name=trim(_payload->>'business_name'),customer_email=lower(trim(_payload->>'customer_email')),customer_phone=nullif(trim(_payload->>'customer_phone'),''),privacy_consent_at=now(),report_consent_at=now(),status='completed',completed_at=now(),current_question=15,payment_status='PENDING' WHERE id=aid;
 SELECT s.price INTO price FROM public.quick_product_settings s WHERE s.id=true;
 INSERT INTO public.orders(organization_id,quick_assessment_id,service,amount,currency,status) VALUES(NULL,aid,'FOOD BIZ SCORE Quick Assessment Report',price,'MNT','PENDING') RETURNING id INTO oid;
 RETURN oid;
END $function$;

CREATE OR REPLACE FUNCTION public.get_quick_public_assessment(_id uuid,_token_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a public.quick_assessments; result jsonb; answers jsonb; payment jsonb; report jsonb;
BEGIN
 SELECT * INTO a FROM public.quick_assessments WHERE id=_id AND scoring_version IN ('quick-2.0','quick-2.1') AND resume_token_hash=_token_hash AND resume_expires_at>now();
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('question_code',q.criterion_code,'answer_score',v.answer_score,'answer_option',v.answer_option) ORDER BY q.display_order),'[]'::jsonb) INTO answers FROM public.quick_assessment_answers v JOIN public.quick_scoring_criteria q ON q.id=v.criterion_id WHERE v.assessment_id=a.id;
 SELECT jsonb_build_object('total_score',r.total_score,'maturity_level',r.maturity_level,'category_scores',r.category_scores,'calculated_at',r.calculated_at) INTO result FROM public.quick_score_results r WHERE r.assessment_id=a.id;
 SELECT jsonb_build_object('order_id',o.id,'order_status',o.status,'amount',o.amount,'currency',o.currency,'payment_id',p.id,'payment_status',p.status,'provider',p.provider,'provider_status',p.provider_status,'provider_reference',p.provider_reference,'invoice_payload',p.invoice_payload,'expires_at',p.expires_at) INTO payment FROM public.orders o LEFT JOIN public.payments p ON p.order_id=o.id WHERE o.quick_assessment_id=a.id;
 SELECT jsonb_build_object('status',r.report_status,'generated_at',r.generated_at,'attempts',r.generation_attempts) INTO report FROM public.quick_report_records r WHERE r.assessment_id=a.id AND r.report_version=a.scoring_version;
 RETURN jsonb_build_object('id',a.id,'scoring_version',a.scoring_version,'status',a.status,'current_question',a.current_question,'business_type',a.business_type,'business_name',a.business_name,'customer_name',a.customer_name,'customer_email',a.customer_email,'customer_phone',a.customer_phone,'language',a.language,'payment_status',a.payment_status,'resume_expires_at',a.resume_expires_at,'completed_at',a.completed_at,'answers',answers,'result',result,'payment',payment,'report',report);
END $function$;

CREATE OR REPLACE FUNCTION public.record_quick_payment_verification(_payload jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE o public.orders; p public.payments; aid uuid; ver text; next_status text;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=(_payload->>'order_id')::uuid AND quick_assessment_id IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Quick order not found'; END IF;
 SELECT * INTO p FROM public.payments WHERE order_id=o.id FOR UPDATE;
 IF NOT FOUND OR p.provider_reference IS DISTINCT FROM _payload->>'provider_reference' THEN RAISE EXCEPTION 'Payment invoice mismatch'; END IF;
 aid:=o.quick_assessment_id;
 SELECT scoring_version INTO ver FROM public.quick_assessments WHERE id=aid;
 IF o.status='PAID' THEN RETURN aid; END IF;
 IF coalesce((_payload->>'verified')::boolean,false) THEN
  IF _payload->>'provider_status'<>'PAID' THEN RAISE EXCEPTION 'Provider has not confirmed payment'; END IF;
  UPDATE public.payments SET status='PAID',provider_status='PAID',paid_at=now(),updated_at=now() WHERE id=p.id;
  UPDATE public.orders SET status='PAID' WHERE id=o.id;
  UPDATE public.quick_assessments SET payment_status='PAID' WHERE id=aid;
  INSERT INTO public.quick_report_records(assessment_id,user_id,report_version,report_status) VALUES(aid,NULL,ver,'pending') ON CONFLICT(assessment_id,report_version) DO NOTHING;
  INSERT INTO public.audit_logs(actor_id,action,entity,entity_id,details) VALUES(NULL,'quick_payment_verified','orders',o.id::text,jsonb_build_object('provider',p.provider,'amount',o.amount));
 ELSE
  next_status:=coalesce(_payload->>'provider_status','PENDING');
  IF next_status NOT IN('PENDING','FAILED','EXPIRED','CANCELLED','REFUNDED') THEN RAISE EXCEPTION 'Invalid provider status'; END IF;
  UPDATE public.payments SET status=next_status,provider_status=next_status,updated_at=now() WHERE id=p.id;
  UPDATE public.orders SET status=next_status WHERE id=o.id;
  UPDATE public.quick_assessments SET payment_status=next_status WHERE id=aid;
 END IF;
 RETURN aid;
END $function$;

CREATE OR REPLACE FUNCTION public.claim_quick_report(_assessment_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE claimed boolean; ver text;
BEGIN
 SELECT scoring_version INTO ver FROM public.quick_assessments WHERE id=_assessment_id AND scoring_version IN ('quick-2.0','quick-2.1') AND status='completed' AND payment_status='PAID';
 IF ver IS NULL THEN RAISE EXCEPTION 'Verified payment required'; END IF;
 UPDATE public.quick_report_records SET report_status='generating',generation_attempts=generation_attempts+1,last_error=NULL WHERE assessment_id=_assessment_id AND report_version=ver AND report_status IN('pending','failed') RETURNING true INTO claimed;
 RETURN coalesce(claimed,false);
END $function$;

CREATE OR REPLACE FUNCTION public.quick_admin_metrics() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE uid uuid:=auth.uid();
BEGIN
 IF uid IS NULL OR NOT public.has_role(uid,'super_admin') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN (SELECT jsonb_build_object('total',count(*),'completed',count(*) FILTER(WHERE status='completed'),'paid',count(*) FILTER(WHERE payment_status='PAID'),'pending_payments',count(*) FILTER(WHERE payment_status='PENDING' AND status='completed'),'reports_generated',count(*) FILTER(WHERE EXISTS(SELECT 1 FROM public.quick_report_records r WHERE r.assessment_id=a.id AND r.report_status='generated')),'revenue',(SELECT coalesce(sum(o.amount),0) FROM public.orders o WHERE o.status='PAID' AND o.quick_assessment_id IN(SELECT id FROM public.quick_assessments WHERE scoring_version IN ('quick-2.0','quick-2.1'))),'average_score',(SELECT coalesce(round(avg(r.total_score),1),0) FROM public.quick_score_results r WHERE r.assessment_id IN(SELECT id FROM public.quick_assessments WHERE scoring_version IN ('quick-2.0','quick-2.1'))),'completion_rate',CASE WHEN count(*)=0 THEN 0 ELSE round(count(*) FILTER(WHERE status='completed')::numeric/count(*)*100,1) END) FROM public.quick_assessments a WHERE a.scoring_version IN ('quick-2.0','quick-2.1'));
END $function$;

DROP POLICY quick_v2_categories_public_read ON public.quick_scoring_categories;
CREATE POLICY quick_v2_categories_public_read ON public.quick_scoring_categories FOR SELECT TO anon USING (scoring_version IN ('quick-2.0','quick-2.1') AND is_active);
DROP POLICY quick_v2_criteria_public_read ON public.quick_scoring_criteria;
CREATE POLICY quick_v2_criteria_public_read ON public.quick_scoring_criteria FOR SELECT TO anon USING (scoring_version IN ('quick-2.0','quick-2.1') AND is_active);