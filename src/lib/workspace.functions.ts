import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {z} from 'zod';
import {calculateScore,calculateKpis, type Answers, type FinancialData} from './scoring';

export const getWorkspace=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:organizations,error}=await context.supabase.from('organizations').select('*, assessments(*,score_results(*),financial_records(*),business_profiles(*),assessment_answers(criterion_id,score))').order('created_at',{ascending:false}).order('updated_at',{referencedTable:'assessments',ascending:false}).limit(100).limit(30,{referencedTable:'assessments'});
 if(error) throw new Error(error.message);
 const [{data:roles,error:roleError},{data:profile,error:profileError},{data:editable,error:editError}]=await Promise.all([
 context.supabase.from('user_roles').select('role').eq('user_id',context.userId).limit(4),
 context.supabase.from('profiles').select('display_name,email,phone,preferred_language').eq('id',context.userId).maybeSingle(),
 context.supabase.rpc('editable_org_ids'),
 ]);
 if(roleError||profileError||editError)throw new Error('Бүртгэлийн мэдээлэл уншихад алдаа гарлаа.');
 return {organizations:organizations??[],roles:roles?.map(r=>r.role)??[],profile,editable:editable??[]};
});
export const createOrganization=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(z.object({name:z.string().min(2).max(200),business_type:z.enum(['restaurant','cafe','canteen','catering','production','institutional']),location:z.string().max(200),benchmark_consent:z.boolean()}))
 .handler(async({data,context})=>{
 const id=crypto.randomUUID();
 const {error}=await context.supabase.from('organizations').insert({...data,id,created_by:context.userId});
 if(error) throw new Error('Байгууллага үүсгэх эрхгүй эсвэл мэдээлэл буруу байна.');
 const {data:org,error:readError}=await context.supabase.from('organizations').select().eq('id',id).single();
 if(readError)throw new Error('Байгууллага уншихад алдаа гарлаа.');return org;
 });
export const getAssessment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid()})).handler(async({data,context})=>{
 const {data:assessment,error}=await context.supabase.from('assessments').select('*, organizations(*),assessment_answers(*),business_profiles(*),financial_records(*),score_results(*),recommendations(*)').eq('id',data.id).single();
 if(error) throw new Error('Үнэлгээ олдсонгүй эсвэл хандах эрхгүй.'); return assessment;
});
const saveSchema=z.object({id:z.string().uuid().optional(),organization_id:z.string().uuid(),step:z.number().int().min(1).max(6),complete:z.boolean(),profile:z.record(z.string(),z.union([z.string(),z.number(),z.null()])),financial:z.record(z.string(),z.number().finite().nullable()),answers:z.record(z.string(),z.number().int().min(0).max(5).nullable()),notes:z.record(z.string(),z.string().max(4000))});
export const saveAssessment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(saveSchema).handler(async({data,context})=>{
 const scores=calculateScore(data.answers);const kpis=calculateKpis(data.financial);
 if(data.complete && scores.assessed<70) throw new Error('Бүх 70 шалгуурыг үнэлсний дараа дуусгана уу.');
 const {data:id,error}=await context.supabase.rpc('save_assessment_bundle',{_payload:{...data,id:data.id??null}});
 if(error||!id)throw new Error('Үнэлгээ хадгалагдсангүй. Хандах эрх болон оруулсан мэдээллээ шалгана уу.');
 return {id,scores,kpis};
});
export type Workspace=Awaited<ReturnType<typeof getWorkspace>>;
export type Organization=Workspace['organizations'][number];
export type AssessmentDetail=Awaited<ReturnType<typeof getAssessment>>;
export const asFinancial=(v:unknown):FinancialData=>{if(!v||typeof v!=='object'||Array.isArray(v))return {};return Object.fromEntries(Object.entries(v).filter(([,n])=>n===null||typeof n==='number'))};
export const asAnswers=(v:AssessmentDetail['assessment_answers']):Answers=>Object.fromEntries(v.map(a=>[a.criterion_id,a.score]));
