CREATE OR REPLACE FUNCTION public.quick_assert_version(_version text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE universal boolean:=_version LIKE 'universal-%';
BEGIN
 IF _version='quick-2.0' THEN
  IF (SELECT count(*) FROM public.quick_scoring_categories WHERE scoring_version=_version)<>6
   OR (SELECT sum(weight) FROM public.quick_scoring_categories WHERE scoring_version=_version) IS DISTINCT FROM 100::numeric
   OR (SELECT count(*) FROM public.quick_scoring_criteria WHERE scoring_version=_version)<>15
   OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria WHERE scoring_version=_version AND NOT is_active)
   OR EXISTS(SELECT 1 FROM public.quick_scoring_categories c LEFT JOIN (VALUES('financial_management',21.428571::numeric,3,1),('food_cost_inventory',21.428571::numeric,3,2),('operations_safety',14.285714::numeric,2,3),('human_resources',14.285714::numeric,2,4),('customer_marketing',21.428571::numeric,3,5),('strategy',7.142859::numeric,1,6)) v(code,weight,n,display_order) ON v.code=c.category_code WHERE c.scoring_version=_version AND (NOT c.is_active OR v.code IS NULL OR c.weight<>v.weight OR c.expected_criteria<>v.n OR c.display_order<>v.display_order))
   OR EXISTS(SELECT 1 FROM public.quick_scoring_criteria q WHERE q.scoring_version=_version AND (q.criterion_code<>'Q'||lpad(q.display_order::text,2,'0') OR q.display_order NOT BETWEEN 1 AND 15))
   OR (SELECT count(*) FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version=_version AND c.category_code='financial_management')<>4
   OR NOT EXISTS(SELECT 1 FROM public.quick_scoring_criteria q JOIN public.quick_scoring_categories c ON c.id=q.category_id WHERE q.scoring_version=_version AND q.criterion_code='Q01' AND c.category_code='financial_management' AND q.scoring_guidance->>'unscored'='true')
  THEN RAISE EXCEPTION 'Quick Score V2 methodology is not ready'; END IF;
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