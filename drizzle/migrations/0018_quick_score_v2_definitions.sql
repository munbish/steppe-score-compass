ALTER TABLE public.quick_scoring_criteria DROP CONSTRAINT quick_scoring_criteria_scoring_guidance_check;
ALTER TABLE public.quick_scoring_criteria ADD CONSTRAINT quick_scoring_criteria_scoring_guidance_check CHECK (jsonb_typeof(scoring_guidance)='object' AND ((scoring_version='quick-2.0' AND ((criterion_code='Q01' AND scoring_guidance->>'unscored'='true' AND scoring_guidance ? 'options') OR (criterion_code<>'Q01' AND scoring_guidance ?& ARRAY['0','1','2','3']))) OR (scoring_version<>'quick-2.0' AND scoring_guidance ?& ARRAY['0','1','2','3','4'])));
CREATE INDEX quick_product_settings_updated_by_idx ON public.quick_product_settings(updated_by);
INSERT INTO public.quick_scoring_categories(scoring_version,category_code,name_mn,name_en,description_mn,weight,expected_criteria,display_order) VALUES
('quick-2.0','financial_management','Санхүүгийн удирдлага','Financial Management','Орлого, зарлага, ашиг ба мөнгөн урсгалын удирдлага',21.428571,3,1),
('quick-2.0','food_cost_inventory','Хүнсний өртөг ба бараа материал','Food Cost & Inventory','Орцын өртөг, үлдэгдэл ба хаягдлын хяналт',21.428571,3,2),
('quick-2.0','operations_safety','Үйл ажиллагаа ба хүнсний аюулгүй байдал','Operations & Food Safety','Стандарт, зааварчилгаа ба эрүүл ахуйн хяналт',14.285714,2,3),
('quick-2.0','human_resources','Хүний нөөц','Human Resources','Үүрэг, хариуцлага, сургалт ба гүйцэтгэл',14.285714,2,4),
('quick-2.0','customer_marketing','Хэрэглэгчийн үйлчилгээ ба маркетинг','Customer Service & Marketing','Сэтгэл ханамж, борлуулалт ба маркетинг',21.428571,3,5),
('quick-2.0','strategy','Бизнесийн удирдлага ба стратеги','Business Management & Strategy','Зорилго, KPI ба хөгжлийн төлөвлөгөө',7.142859,1,6);
INSERT INTO public.quick_scoring_criteria(scoring_version,criterion_code,category_id,question_mn,explanation_mn,scoring_guidance,display_order)
SELECT 'quick-2.0',x.code,c.id,x.question,CASE WHEN x.code='Q01' THEN 'Өөрийн үйл ажиллагаанд тохирох нэг төрлийг сонгоно уу.' ELSE 'Одоогийн хэрэгжилтэд хамгийн ойр нэг хариултыг сонгоно уу.' END,CASE WHEN x.code='Q01' THEN '{"unscored":true,"options":[{"code":"restaurant_cafe","label":"Ресторан / кафе"},{"code":"catering_canteen","label":"Катеринг / нийтийн хоол"},{"code":"food_production","label":"Хүнсний үйлдвэрлэл"},{"code":"fast_food_delivery","label":"Түргэн хоол / хүргэлт"},{"code":"hotel_resort","label":"Зочид буудал / амралтын газар"},{"code":"other","label":"Бусад"}]}'::jsonb ELSE '{"0":"Огт хэрэгжүүлдэггүй.","1":"Заримдаа хэрэгжүүлдэг.","2":"Тогтмол хэрэгжүүлдэг.","3":"Системтэй, хэмжүүртэй хэрэгжүүлдэг."}'::jsonb END,x.display_order
FROM (VALUES
('Q01','financial_management','Танай байгууллага ямар төрлийн хоол үйлдвэрлэл, үйлчилгээ эрхэлдэг вэ?',1),
('Q02','financial_management','Сарын орлого, зарлагаа тогтмол бүртгэдэг үү?',2),
('Q03','financial_management','Бодит ашиг, алдагдлаа сар бүр тооцдог уу?',3),
('Q04','financial_management','Мөнгөн урсгал болон төлбөрийн чадвараа хянадаг уу?',4),
('Q05','food_cost_inventory','Хоол бүрийн орц, түүхий эдийн өртгийг тооцдог уу?',5),
('Q06','food_cost_inventory','Хүнсний түүхий эдийн үлдэгдэл, зарцуулалтыг бүртгэдэг үү?',6),
('Q07','food_cost_inventory','Хүнсний хаягдал, илүүдэл зарцуулалтаа хянадаг уу?',7),
('Q08','operations_safety','Үйл ажиллагааны стандарт, зааварчилгаатай юу?',8),
('Q09','operations_safety','Хүнсний аюулгүй байдал, эрүүл ахуйн хяналтыг тогтмол хийдэг үү?',9),
('Q10','human_resources','Ажилтнуудын үүрэг, хариуцлага тодорхой юу?',10),
('Q11','human_resources','Ажилтнуудын сургалт, гүйцэтгэлийг үнэлдэг үү?',11),
('Q12','customer_marketing','Хэрэглэгчийн сэтгэл ханамж, санал гомдлыг бүртгэдэг үү?',12),
('Q13','customer_marketing','Борлуулалт, маркетингийн төлөвлөгөөтэй юу?',13),
('Q14','customer_marketing','Борлуулалтын үзүүлэлт, хэрэглэгчийн давтан худалдан авалтыг хянадаг уу?',14),
('Q15','strategy','Ирэх 3–6 сарын бизнесийн зорилго, KPI, хөгжлийн төлөвлөгөөтэй юу?',15)
) AS x(code,category_code,question,display_order)
JOIN public.quick_scoring_categories c ON c.scoring_version='quick-2.0' AND c.category_code=x.category_code;