ALTER TABLE public.quick_assessments DROP CONSTRAINT quick_assessments_business_type_check;
ALTER TABLE public.quick_assessments ADD CONSTRAINT quick_assessments_business_type_check CHECK(business_type IN('restaurant','cafe','fast_food','canteen','catering','mining_camp_catering','production','delivery','school_kindergarten','bakery','food_court','other','institutional'));
ALTER TABLE public.quick_assessments ADD CONSTRAINT quick_universal_business_type_check CHECK(scoring_version NOT LIKE 'universal-%' OR business_type IN('restaurant','cafe','fast_food','canteen','catering','mining_camp_catering','production','delivery','school_kindergarten','bakery','food_court','other'));
ALTER TABLE public.quick_assessments ALTER COLUMN scoring_version SET DEFAULT 'universal-1.1';

INSERT INTO public.quick_scoring_categories(scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order)
VALUES
 ('universal-1.1','legal_safety','Хууль эрх зүй ба хүнсний аюулгүй байдал','Legal & Food Safety','Хууль эрх зүй болон хүнсний аюулгүй байдлын хэрэгжилт.',15,4,1),
 ('universal-1.1','product_service','Бүтээгдэхүүн ба үйлчилгээний чанар','Product & Service Quality','Бүтээгдэхүүн болон үйлчилгээний чанар.',15,4,2),
 ('universal-1.1','operations_process','Үйл ажиллагаа ба процессын удирдлага','Operations & Process Management','Үйл ажиллагаа болон процессын зохион байгуулалт.',15,4,3),
 ('universal-1.1','finance','Санхүү ба ашигт ажиллагаа','Finance & Profitability','Санхүүгийн хяналт болон ашигт ажиллагаа.',15,4,4),
 ('universal-1.1','sales_marketing','Борлуулалт ба маркетинг','Sales & Marketing','Борлуулалт болон маркетингийн удирдлага.',10,4,5),
 ('universal-1.1','customer_experience','Хэрэглэгчийн туршлага ба сэтгэл ханамж','Customer Experience & Satisfaction','Хэрэглэгчийн туршлага болон сэтгэл ханамж.',10,4,6),
 ('universal-1.1','hr_culture','Хүний нөөц ба байгууллагын соёл','Human Resources & Organizational Culture','Хүний нөөц болон байгууллагын соёл.',10,3,7),
 ('universal-1.1','management_growth','Удирдлага, технологи ба өсөлтийн стратеги','Management, Technology & Growth Strategy','Удирдлага, технологийн хэрэглээ болон өсөлтийн стратеги.',10,3,8)
ON CONFLICT(scoring_version,category_code) DO NOTHING;

CREATE OR REPLACE FUNCTION public.quick_assert_version(_version text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE universal boolean:=_version LIKE 'universal-%';
BEGIN
 IF (SELECT count(*) FROM public.quick_scoring_categories WHERE scoring_version=_version)<>8
 OR (SELECT sum(weight) FROM public.quick_scoring_categories WHERE scoring_version=_version) IS DISTINCT FROM 100::numeric
 OR (SELECT count(*) FROM public.quick_scoring_criteria WHERE scoring_version=_version)<>30
 OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria WHERE scoring_version=_version AND NOT is_active)
 OR EXISTS(SELECT 1 FROM public.quick_scoring_categories c LEFT JOIN (
 SELECT * FROM (VALUES('legal_safety',15,4,1),('product_menu',15,4,2),('operations',15,4,3),('finance',15,4,4),('sales_marketing',10,4,5),('customer',10,4,6),('hr',10,3,7),('management_technology',10,3,8)) x(code,weight,n,display_order) WHERE NOT universal
 UNION ALL
 SELECT * FROM (VALUES('legal_safety',15,4,1),('product_service',15,4,2),('operations_process',15,4,3),('finance',15,4,4),('sales_marketing',10,4,5),('customer_experience',10,4,6),('hr_culture',10,3,7),('management_growth',10,3,8)) x(code,weight,n,display_order) WHERE universal
 ) v ON v.code=c.category_code
 WHERE c.scoring_version=_version AND (NOT c.is_active OR v.code IS NULL OR c.weight<>v.weight OR c.expected_criteria<>v.n OR c.display_order<>v.display_order OR (SELECT count(*) FROM public.quick_scoring_criteria q WHERE q.category_id=c.id AND q.is_active)<>c.expected_criteria))
 THEN RAISE EXCEPTION 'Express methodology is not ready: exactly eight categories and 30 approved criteria are required'; END IF;
 IF universal AND EXISTS(SELECT 1 FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version=_version
 AND (q.criterion_code<>'Q'||lpad(q.display_order::text,2,'0') OR q.display_order NOT BETWEEN
 CASE c.display_order WHEN 1 THEN 1 WHEN 2 THEN 5 WHEN 3 THEN 9 WHEN 4 THEN 13 WHEN 5 THEN 17 WHEN 6 THEN 21 WHEN 7 THEN 25 ELSE 28 END
 AND CASE c.display_order WHEN 1 THEN 4 WHEN 2 THEN 8 WHEN 3 THEN 12 WHEN 4 THEN 16 WHEN 5 THEN 20 WHEN 6 THEN 24 WHEN 7 THEN 27 ELSE 30 END))
 THEN RAISE EXCEPTION 'Universal criteria must be Q01-Q30 in their approved categories'; END IF;
END $$;

DO $update$
DECLARE definition text; original text;
BEGIN
 SELECT pg_get_functiondef(oid) INTO original FROM pg_proc WHERE oid='public.save_quick_assessment(jsonb)'::regprocedure;
 definition:=replace(original,'version:=coalesce(_payload->>''scoring_version'',''express-1.0'');',
 'version:=coalesce(_payload->>''scoring_version'',(SELECT scoring_version FROM public.quick_assessments WHERE id=aid AND organization_id=oid),''universal-1.1'');');
 definition:=replace(definition,'IF aid IS NULL THEN',
 'IF aid IS NULL THEN
  IF version LIKE ''universal-%'' AND NOT (_payload ? ''business_type'') THEN RAISE EXCEPTION ''Select a universal business type before starting''; END IF;');
 IF definition=original OR strpos(definition,'''universal-1.1''')=0 THEN RAISE EXCEPTION 'Unexpected existing Express save function'; END IF;
 EXECUTE definition;
END $update$;
COMMENT ON TABLE public.quick_scoring_criteria IS 'Exact owner-approved questions remain unseeded. Universal Version 1.1 criterion_code is the stable question ID Q01-Q30; business type never changes questions or weights.';