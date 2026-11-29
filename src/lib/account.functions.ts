import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/integrations/supabase/types';
import {z} from 'zod';

async function requireRole(client:SupabaseClient<Database>,userId:string,role:'super_admin'|'consultant') {
 const {data,error}=await client.rpc('has_role',{_user_id:userId,_role:role});
 if(error||!data)throw new Error('Энэ хэсэгт хандах эрхгүй.');
}
export const updateProfile=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(z.object({display_name:z.string().trim().min(1).max(120),phone:z.string().max(40),preferred_language:z.enum(['mn','en'])}))
 .handler(async({data,context})=>{
 const {data:profile,error}=await context.supabase.from('profiles').update({...data,updated_at:new Date().toISOString()}).eq('id',context.userId).select('display_name,phone,preferred_language').single();
 if(error)throw new Error('Профайл хадгалахад алдаа гарлаа.');return profile;
 });
export const getAdministration=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 await requireRole(context.supabase,context.userId,'super_admin');
 const results=await Promise.all([
 context.supabase.from('profiles').select('id,display_name,email').order('created_at',{ascending:false}).limit(100),
 context.supabase.from('user_roles').select('id,user_id,role').order('id').limit(400),
 context.supabase.from('organizations').select('id,name,consultant_id').order('created_at',{ascending:false}).limit(100),
 context.supabase.from('organization_members').select('id,organization_id,user_id,member_role').order('created_at',{ascending:false}).limit(400),
 context.supabase.from('audit_logs').select('id,actor_id,action,entity,entity_id,created_at').order('created_at',{ascending:false}).limit(50),
 context.supabase.from('scoring_versions').select('version,description,is_active').order('created_at',{ascending:false}).limit(20),
 ]);
 if(results.some(r=>r.error))throw new Error('Удирдлагын мэдээлэл уншихад алдаа гарлаа.');
 const [profiles,roles,organizations,members,audit,versions]=results;
 return {profiles:profiles?.data??[],roles:roles?.data??[],organizations:organizations?.data??[],members:members?.data??[],audit:audit?.data??[],versions:versions?.data??[],self:context.userId};
});
export const manageRole=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(z.object({user_id:z.string().uuid(),role:z.enum(['super_admin','consultant','business_owner','staff']),remove:z.boolean()}))
 .handler(async({data,context})=>{
 await requireRole(context.supabase,context.userId,'super_admin');
 if(data.remove&&data.role==='super_admin'&&data.user_id===context.userId)throw new Error('Өөрийн админ эрхийг хасах боломжгүй.');
 const result=data.remove?await context.supabase.from('user_roles').delete().eq('user_id',data.user_id).eq('role',data.role):await context.supabase.from('user_roles').insert({user_id:data.user_id,role:data.role});
 if(result.error&&result.error.code!=='23505')throw new Error('Эрх шинэчлэхэд алдаа гарлаа.');return {ok:true};
 });
export const manageMembership=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(z.object({organization_id:z.string().uuid(),user_id:z.string().uuid(),member_role:z.enum(['owner','staff']),remove:z.boolean()}))
 .handler(async({data,context})=>{
 await requireRole(context.supabase,context.userId,'super_admin');
 const result=data.remove?await context.supabase.from('organization_members').delete().eq('organization_id',data.organization_id).eq('user_id',data.user_id):await context.supabase.from('organization_members').insert({organization_id:data.organization_id,user_id:data.user_id,member_role:data.member_role});
 if(result.error)throw new Error('Гишүүнчлэл шинэчлэхэд алдаа гарлаа.');return {ok:true};
 });
export const assignConsultant=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
 .inputValidator(z.object({organization_id:z.string().uuid(),consultant_id:z.string().uuid().nullable()}))
 .handler(async({data,context})=>{
 await requireRole(context.supabase,context.userId,'super_admin');
 const {error}=await context.supabase.from('organizations').update({consultant_id:data.consultant_id}).eq('id',data.organization_id);
 if(error)throw new Error('Зөвлөх оноох боломжгүй.');return {ok:true};
 });
export const getConsultingAccess=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:admin}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'super_admin'});
 if(!admin)await requireRole(context.supabase,context.userId,'consultant');
 const {data,error}=await context.supabase.from('organizations').select('id,name,business_type,location').order('created_at',{ascending:false}).limit(100);
 if(error)throw new Error('Байгууллагын мэдээлэл уншихад алдаа гарлаа.');return data??[];
});