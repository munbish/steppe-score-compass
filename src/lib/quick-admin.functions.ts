import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { startQuickReportJob } from './quick-report-job.server';
import { startRun } from '@lovable.dev/workflows-sdk';
import { quickReportEmail } from './workflows/quick-report-email';
import { quickRateLimit } from './quick-v2.server';

const quickScoreVersions = ['quick-2.0', 'quick-2.1'];

async function requireAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'super_admin' });
  if (error || !data) throw new Error('Энэ хэсэгт зөвхөн Супер Админ хандаж болно.');
}
const metricsSchema = z.object({ total: z.number(), completed: z.number(), paid: z.number(), pending_payments: z.number(), reports_generated: z.number(), revenue: z.number(), average_score: z.number(), completion_rate: z.number() });
const settingsSchema = z.object({
  price: z.number().int().min(1000).max(1000000),
  category_weights: z.object({
    financial_management: z.number().min(0).max(100),
    food_cost_inventory: z.number().min(0).max(100),
    operations_safety: z.number().min(0).max(100),
    human_resources: z.number().min(0).max(100),
    customer_marketing: z.number().min(0).max(100),
    strategy: z.number().min(0).max(100),
  }).strict(),
}).superRefine((value, context) => {
  if (Math.abs(Object.values(value.category_weights).reduce((sum, weight) => sum + weight, 0) - 100) > 0.000001) context.addIssue({ code: 'custom', message: 'Ангиллын жингийн нийлбэр 100% байх ёстой.' });
});

export const getQuickV2Admin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ search: z.string().max(120), page: z.number().int().min(0).max(10000) })).handler(async ({ data, context }) => {
  await requireAdmin(context);
  let query = context.supabase.from('quick_assessments').select('id,business_name,customer_name,customer_email,business_type,status,payment_status,created_at,completed_at,quick_score_results(total_score,maturity_level),orders(id,status,amount,payments(id,status,provider,provider_reference)),quick_report_records(report_status,report_version,generation_attempts,last_error,email_status,email_sent_at,email_attempts,email_last_error)', { count: 'exact' }).in('scoring_version', quickScoreVersions).order('created_at', { ascending: false }).order('id').range(data.page * 25, data.page * 25 + 24);
  const search = data.search.trim();
  if (z.string().uuid().safeParse(search).success) query = query.eq('id', search);
  else if (search) {
    const safe = search.replace(/[%,().]/g, '').slice(0, 100);
    if (safe) query = query.or(`business_name.ilike.%${safe}%,customer_email.ilike.%${safe}%`);
  }
  const [rows, metrics, settings] = await Promise.all([
    query,
    context.supabase.rpc('quick_admin_metrics'),
    context.supabase.from('quick_product_settings').select('price,currency,recipient_name,category_weights,updated_at').eq('id', true).single(),
  ]);
  if (rows.error || metrics.error || settings.error) throw new Error('Quick Score удирдлагын мэдээлэл уншигдсангүй.');
  return { rows: rows.data ?? [], count: rows.count ?? 0, metrics: metricsSchema.parse(metrics.data), settings: { ...settings.data, category_weights: settingsSchema.shape.category_weights.parse(settings.data.category_weights) } };
});

export const getQuickV2AdminDetail = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  await requireAdmin(context);
  const assessmentQuery = await context.supabase.from('quick_assessments').select('id,business_name,business_type,customer_name,customer_email,customer_phone,language,status,payment_status,created_at,completed_at,privacy_consent_at,report_consent_at,report_email_verified_at,scoring_version,orders(id,service,amount,currency,status,created_at,payments(id,status,provider,provider_reference,provider_status,paid_at)),quick_report_records(report_status,report_version,generation_attempts,last_error,generated_at,email_status,email_sent_at,email_attempts,email_last_error,email_resend_count,email_provider_message_id)').eq('id', data.id).in('scoring_version', quickScoreVersions).single();
  if (assessmentQuery.error || !assessmentQuery.data) throw new Error('Үнэлгээний дэлгэрэнгүй мэдээлэл уншигдсангүй.');
  const version = assessmentQuery.data.scoring_version;
  const [answers, result, categories] = await Promise.all([
    context.supabase.from('quick_assessment_answers').select('answer_score,answer_option,answered_at,quick_scoring_criteria(criterion_code,question_mn,display_order)').eq('assessment_id', data.id).eq('scoring_version', version).limit(15),
    context.supabase.from('quick_score_results').select('total_score,maturity_level,category_scores,calculated_at').eq('assessment_id', data.id).maybeSingle(),
    context.supabase.from('quick_scoring_categories').select('category_code,name_mn,display_order').eq('scoring_version', version).order('display_order').limit(6),
  ]);
  if (answers.error || result.error || categories.error) throw new Error('Үнэлгээний дэлгэрэнгүй мэдээлэл уншигдсангүй.');
  return { assessment: assessmentQuery.data, answers: answers.data ?? [], result: result.data, categories: categories.data ?? [] };
});

export const updateQuickV2Settings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(settingsSchema).handler(async ({ data, context }) => {
  await requireAdmin(context);
  const { error } = await context.supabase.from('quick_product_settings').update({ price: data.price, category_weights: data.category_weights, updated_by: context.userId, updated_at: new Date().toISOString() }).eq('id', true);
  if (error) throw new Error('Үнэ ба жингийн тохиргоо хадгалагдсангүй.');
  return { ok: true };
});

export const retryQuickV2AdminReport = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  await requireAdmin(context);
  const { data: assessment, error } = await context.supabase.from('quick_assessments').select('id,status,payment_status').eq('id', data.id).in('scoring_version', quickScoreVersions).single();
  if (error || assessment.status !== 'completed' || assessment.payment_status !== 'PAID') throw new Error('Зөвхөн төлбөр баталгаажсан үнэлгээний тайланг дахин үүсгэнэ.');
  const { data: report, error: reportError } = await context.supabase.from('quick_report_records').select('report_status,generation_attempts')
    .eq('assessment_id', data.id).in('report_version', quickScoreVersions).single();
  if (reportError || !report) throw new Error('Тайлангийн төлөв олдсонгүй.');
  if (report.report_status !== 'generated') await startQuickReportJob(data.id, report.generation_attempts);
  return { ok: true };
});

export const downloadQuickV2AdminReport = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  await requireAdmin(context);
  const { data: report, error } = await context.supabase.from('quick_report_records').select('report_storage_path,report_status').eq('assessment_id', data.id).in('report_version', quickScoreVersions).single();
  if (error || report.report_status !== 'generated' || !report.report_storage_path) throw new Error('Бэлэн тайлан олдсонгүй.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: signed, error: signError } = await supabaseAdmin.storage.from('quick-reports').createSignedUrl(report.report_storage_path, 60, { download: `food-biz-score-${data.id}.pdf` });
  if (signError || !signed?.signedUrl) throw new Error('Тайлангийн холбоос үүсгэсэнгүй.');
  return { url: signed.signedUrl };
});

export const retryQuickV2AdminEmail = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  await requireAdmin(context);
  const { data: assessment, error } = await context.supabase.from('quick_assessments')
    .select('payment_status,report_email_verified_at,quick_report_records(report_status,email_resend_count)')
    .eq('id', data.id).in('scoring_version', quickScoreVersions).single();
  const report = assessment?.quick_report_records[0];
  if (error || !assessment?.report_email_verified_at || assessment.payment_status !== 'PAID' || report?.report_status !== 'generated') throw new Error('Бэлэн төлбөртэй тайлан болон баталгаажсан анхны имэйл шаардлагатай.');
  await quickRateLimit(data.id, 'admin-email-resend', 3, 86400);
  await startRun(quickReportEmail, { assessmentId: data.id, resend: true }, { idempotencyKey: `qs-admin-resend:${data.id}:${report.email_resend_count}` });
  return { requested: true };
});
