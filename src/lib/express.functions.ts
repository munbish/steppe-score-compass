import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {EXPRESS_VERSION,expressSaveSchema} from './express';

export const getExpressAccess=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const [orgs,authorized,roles,members]=await Promise.all([
  context.supabase.from('organizations').select('id,name').order('name').limit(100),
  context.supabase.rpc('quick_authorized_org_ids'),
  context.supabase.from('user_roles').select('role').eq('user_id',context.userId).limit(4),
  context.supabase.from('organization_members').select('organization_id,member_role').eq('user_id',context.userId).order('created_at').limit(100),
 ]);
 if(orgs.error||authorized.error||roles.error||members.error)throw new Error('Үнэлгээний эрхийн мэдээлэл уншигдсангүй.');
 const userRoles=roles.data.map(r=>r.role);const ids=new Set(authorized.data);
 const organizations=orgs.data.filter(o=>ids.has(o.id)).map(o=>({...o,canCreate:userRoles.includes('super_admin')||(userRoles.includes('business_owner')&&!userRoles.includes('staff')&&!userRoles.includes('consultant')&&members.data.some(m=>m.organization_id===o.id&&m.member_role==='owner'))}));
 return {organizations};
});
export const getExpressHistory=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({page:z.number().int().min(0).max(100000)})).handler(async({context,data})=>{
 const {data:rows,error,count}=await context.supabase.from('quick_assessments').select('id,organization_id,business_name,business_type,status,scoring_version,updated_at,completed_at,quick_score_results(total_score,maturity_level)',{count:'exact'}).order('updated_at',{ascending:false}).order('id').range(data.page*20,data.page*20+19);
 if(error)throw new Error('Express үнэлгээний түүх уншигдсангүй.');return {rows:rows??[],count:count??0};
});
export const getExpressDetail=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid().optional()})).handler(async({context,data})=>{
 let assessment=null;
 if(data.id){
  const response=await context.supabase.from('quick_assessments').select('*').eq('id',data.id).single();
  if(response.error)throw new Error('Үнэлгээ олдсонгүй эсвэл хандах эрхгүй.');assessment=response.data;
 }
 const version=assessment?.scoring_version??EXPRESS_VERSION;
 const [cats,questions,values,result]=await Promise.all([
  context.supabase.from('quick_scoring_categories').select('*').eq('scoring_version',version).order('display_order').limit(8),
  context.supabase.from('quick_scoring_criteria').select('*').eq('scoring_version',version).order('display_order').limit(30),
  assessment?context.supabase.from('quick_assessment_answers').select('criterion_id,answer_score').eq('assessment_id',assessment.id).order('criterion_id').limit(30):Promise.resolve({data:[],error:null}),
  assessment?context.supabase.from('quick_score_results').select('*').eq('assessment_id',assessment.id).maybeSingle():Promise.resolve({data:null,error:null}),
 ]);
 if(cats.error||questions.error||values.error||result.error)throw new Error('Үнэлгээний мэдээлэл уншигдсангүй.');
 if(cats.data.length!==8||questions.data.length!==30||cats.data.reduce((sum,c)=>sum+c.weight,0)!==100||cats.data.some(c=>!c.is_active||questions.data.filter(q=>q.category_id===c.id&&q.is_active).length!==c.expected_criteria))throw new Error('Үнэлгээний аргачлал бэлэн биш байна.');
 const codeById=new Map(questions.data.map(q=>[q.id,q.criterion_code]));
 const answers:Record<string,number>={};
 for(const value of values.data??[]){const code=codeById.get(value.criterion_id);if(code)answers[code]=value.answer_score;}
 return {assessment,categories:cats.data,criteria:questions.data,answers,result:result.data};
});
export const saveExpress=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(expressSaveSchema).handler(async({context,data})=>{
 const {confirmed:_,...payload}=data;
 const {data:id,error}=await context.supabase.rpc('save_quick_assessment',{_payload:payload});
 if(error||!id)throw new Error('Үнэлгээ хадгалагдсангүй. Хандах эрх, төлөв болон хариултаа шалгана уу.');
 return {id};
});
export type ExpressDetail=Awaited<ReturnType<typeof getExpressDetail>>;