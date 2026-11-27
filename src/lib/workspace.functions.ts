import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {z} from 'zod';
import {calculateScore,calculateKpis, type Answers, type FinancialData} from './scoring';

export const getWorkspace=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:organizations,error}=await context.supabase.from('organizations').select('*, assessments(*,score_results(*),financial_records(*),business_profiles(*))').order('created_at',{ascending:false}).limit(100);
 if(error) throw new Error(error.message);
 const {data:roles}=await context.supabase.from('user_roles').select('role').eq('user_id',context.userId).limit(3);
 const {data:profile}=await context.supabase.from('profiles').select('display_name,email').eq('id',context.userId).maybeSingle();
 return {organizations:organizations??[],roles:roles?.map(r=>r.role)??[],profile};
});
export const createOrganization=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(z.object({name:z.string().min(2).max(200),business_type:z.enum(['restaurant','cafe','canteen','catering','production','institutional']),location:z.string().max(200),benchmark_consent:z.boolean()}))
 .handler(async({data,context})=>{
 const {data:org,error}=await context.supabase.from('organizations').insert({...data,created_by:context.userId}).select().single();
 if(error) throw new Error(error.message); return org;
 });
export const getAssessment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid()})).handler(async({data,context})=>{
 const {data:assessment,error}=await context.supabase.from('assessments').select('*, organizations(*),assessment_answers(*),business_profiles(*),financial_records(*),score_results(*),recommendations(*)').eq('id',data.id).single();
 if(error) throw new Error('Үнэлгээ олдсонгүй эсвэл хандах эрхгүй.'); return assessment;
});
const saveSchema=z.object({id:z.string().uuid().optional(),organization_id:z.string().uuid(),step:z.number().int().min(1).max(6),complete:z.boolean(),profile:z.record(z.string(),z.union([z.string(),z.number(),z.null()])),financial:z.record(z.string(),z.number().finite().nullable()),answers:z.record(z.string(),z.number().int().min(0).max(5).nullable()),notes:z.record(z.string(),z.string().max(4000))});
export const saveAssessment=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(saveSchema).handler(async({data,context})=>{
 const scores=calculateScore(data.answers);const kpis=calculateKpis(data.financial);
 if(data.complete && scores.assessed<70) throw new Error('Бүх 70 шалгуурыг үнэлсний дараа дуусгана уу.');
 const payload={organization_id:data.organization_id,current_step:data.step,status:data.complete?'completed':'draft',scoring_version:'1.0',updated_at:new Date().toISOString(),...(data.complete?{completed_at:new Date().toISOString()}:{} )};
 const result=data.id ? await context.supabase.from('assessments').update(payload).eq('id',data.id).eq('organization_id',data.organization_id).select('id').single() : await context.supabase.from('assessments').insert({...payload,created_by:context.userId,period:new Date().toISOString().slice(0,7)}).select('id').single();
 if(result.error || !result.data) throw new Error('Үнэлгээ хадгалахад алдаа гарлаа.');
 const id=result.data.id; const base={assessment_id:id,organization_id:data.organization_id};
 const blocks=await Promise.all([
 context.supabase.from('business_profiles').upsert({...base,data:data.profile}),
 context.supabase.from('financial_records').upsert({...base,data:data.financial}),
 context.supabase.from('score_results').upsert({...base,overall:scores.overall,coverage:scores.coverage,category_scores:Object.fromEntries(scores.categories.map(c=>[c.id,c.score])),kpis}),
 context.supabase.from('assessment_answers').upsert(Object.entries(data.answers).map(([criterion_id,score])=>({...base,criterion_id,score,note:data.notes[criterion_id]??''})),{onConflict:'assessment_id,criterion_id'}),
 ]);
 const failure=blocks.find(b=>b.error);if(failure?.error) throw new Error('Зарим мэдээлэл хадгалагдаагүй. Дахин хадгална уу.');
 await context.supabase.from('audit_logs').insert({actor_id:context.userId,action:data.complete?'assessment_completed':'assessment_saved',entity:'assessments',entity_id:id});
 return {id,scores,kpis};
});
export type Workspace=Awaited<ReturnType<typeof getWorkspace>>;
export type Organization=Workspace['organizations'][number];
export type AssessmentDetail=Awaited<ReturnType<typeof getAssessment>>;
export const asFinancial=(v:unknown):FinancialData=>{if(!v||typeof v!=='object'||Array.isArray(v))return {};return Object.fromEntries(Object.entries(v).filter(([,n])=>n===null||typeof n==='number'))};
export const asAnswers=(v:AssessmentDetail['assessment_answers']):Answers=>Object.fromEntries(v.map(a=>[a.criterion_id,a.score]));
