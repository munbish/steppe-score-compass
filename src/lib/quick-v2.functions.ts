import { createServerFn } from '@tanstack/react-start';
import { getRequest, getRequestHeader } from '@tanstack/react-start/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { QUICK_V2_VERSION, quickV2AccessSchema, quickV2AnswerSchema, quickV2ContactSchema } from './quick-v2';
import { approveQuickMockByAccess, createQuickInvoiceForAssessment, hashQuickToken, quickRateLimit, quickReportDownloadUrl, readQuickPublic, verifyQuickPaymentByAccess } from './quick-v2.server';
import { generateQuickReportForAssessment } from './quick-report.server';
import { requireVerifiedPhone } from './verify-mn.server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

function fingerprint() {
  return getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-forwarded-for') ?? 'local';
}
function qpayConfig() {
  return { apiKey: process.env['VERIFY_API_KEY'] };
}

export const getQuickV2Definitions = createServerFn({ method: 'GET' }).handler(async () => {
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
  const client = createClient<Database>(process.env['SUPABASE_URL']!, key, {
    auth: { persistSession: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
  const [categories, criteria] = await Promise.all([
    client.from('quick_scoring_categories').select('*').eq('scoring_version', QUICK_V2_VERSION).order('display_order').limit(6),
    client.from('quick_scoring_criteria').select('*').eq('scoring_version', QUICK_V2_VERSION).order('display_order').limit(15),
  ]);
  if (categories.error || criteria.error || categories.data.length !== 6 || criteria.data.length !== 15 || Math.abs(categories.data.reduce((sum, item) => sum + Number(item.weight), 0) - 100) > 0.000001) throw new Error('Үнэлгээний асуултууд уншигдсангүй.');
  return { categories: categories.data, criteria: criteria.data };
});

export const createQuickV2Assessment = createServerFn({ method: 'POST' }).handler(async () => {
  await quickRateLimit(fingerprint(), 'create', 12);
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Buffer.from(bytes).toString('base64url');
  const tokenHash = await hashQuickToken(token);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.rpc('create_quick_public_assessment', { _token_hash: tokenHash });
  if (error || !data) throw new Error('Үнэлгээ эхлүүлэхэд алдаа гарлаа. Дахин оролдоно уу.');
  return { id: data, token, resumePath: `/quick/${data}#key=${token}` };
});

export const getQuickV2Assessment = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => {
  await quickRateLimit(fingerprint(), `read:${data.id}`, 120);
  return readQuickPublic(data.id, data.token);
});

export const saveQuickV2Answer = createServerFn({ method: 'POST' }).inputValidator(quickV2AnswerSchema).handler(async ({ data }) => {
  await quickRateLimit(fingerprint(), `answer:${data.id}`, 240);
  const current0 = await readQuickPublic(data.id, data.token);
  if (!current0.verified_phone) throw new Error('Үнэлгээ эхлэхийн өмнө утасны дугаараа баталгаажуулна уу.');
  const tokenHash = await hashQuickToken(data.token);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: current, error } = await supabaseAdmin.rpc('save_quick_public_answer', { _payload: { id: data.id, token_hash: tokenHash, question_code: data.question_code, current_question: data.current_question, answer_score: data.answer_score, answer_option: data.answer_option } });
  if (error) throw new Error('Хариулт хадгалагдсангүй. Холболтоо шалгаад дахин оролдоно уу.');
  return { current_question: current };
});

export const completeQuickV2Assessment = createServerFn({ method: 'POST' }).inputValidator(quickV2ContactSchema).handler(async ({ data }) => {
  await quickRateLimit(fingerprint(), `complete:${data.id}`, 30);
  // Verify assessment access before checking the phone or invoking a privileged write.
  const before = await readQuickPublic(data.id, data.token);
  if (before.status !== 'completed') {
    if (!before.verified_phone) throw new Error('Утасны дугаараа баталгаажуулна уу.');
    if (data.customer_phone && data.customer_phone !== before.verified_phone) throw new Error('Баталгаажсан утасны дугаарыг ашиглана уу.');
  }
  if (data.ebarimt_customer_reg_no && data.ebarimt_consumer_no) throw new Error('Байгууллагын регистр эсвэл иргэний eBarimt кодын аль нэгийг оруулна уу.');
  data.customer_phone = before.verified_phone ?? data.customer_phone;
  const tokenHash = await hashQuickToken(data.token);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await supabaseAdmin.rpc('complete_quick_public_assessment', { _payload: {
    id: data.id,
    token_hash: tokenHash,
    customer_name: data.customer_name,
    business_name: data.business_name,
    customer_email: data.customer_email,
    customer_phone: data.customer_phone,
    privacy_accepted: data.privacy_accepted,
    report_accepted: data.report_accepted,
  } });
  if (error) { console.error('[quick-complete]', error.message); throw new Error('Мэдээллээ бүрэн оруулж, бүх 15 асуултад хариулсан эсэхээ шалгана уу.'); }
  // Buyer tax codes may change only before payment.
  await supabaseAdmin.from('orders').update({
    phone: data.customer_phone || null,
    ebarimt_customer_reg_no: data.ebarimt_customer_reg_no || null,
    ebarimt_consumer_no: data.ebarimt_consumer_no || null,
  }).eq('quick_assessment_id', data.id).eq('status', 'PENDING').is('ebarimt_ddtd', null);
  const origin = new URL(getRequest().url).origin;
  return createQuickInvoiceForAssessment(data.id, data.token, origin, qpayConfig());
});

export const createQuickV2Invoice = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => {
  await quickRateLimit(fingerprint(), `invoice:${data.id}`, 30);
  return createQuickInvoiceForAssessment(data.id, data.token, new URL(getRequest().url).origin, qpayConfig());
});

export const verifyQuickV2Payment = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => {
  await quickRateLimit(fingerprint(), `verify:${data.id}`, 600);
  const detail = await verifyQuickPaymentByAccess(data.id, data.token, qpayConfig());
  if (detail.payment_status === 'PAID' && detail.report?.status !== 'generated') await generateQuickReportForAssessment(data.id, new URL(getRequest().url).origin);
  return readQuickPublic(data.id, data.token);
});

export const approveQuickV2MockPayment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(quickV2AccessSchema).handler(async ({ data, context }) => {
  const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'super_admin' });
  if (roleError || !isAdmin) throw new Error('Туршилтын төлбөрийг зөвхөн Super Admin батлах эрхтэй.');
  await quickRateLimit(fingerprint(), `mock:${data.id}`, 20);
  await approveQuickMockByAccess(data.id, data.token);
  const detail = await verifyQuickPaymentByAccess(data.id, data.token, qpayConfig());
  if (detail.payment_status === 'PAID') await generateQuickReportForAssessment(data.id, new URL(getRequest().url).origin);
  return readQuickPublic(data.id, data.token);
});

export const generateQuickV2Report = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => {
  const detail = await readQuickPublic(data.id, data.token);
  if (detail.payment_status !== 'PAID') throw new Error('Тайлан үүсгэхийн өмнө төлбөр баталгаажна.');
  await generateQuickReportForAssessment(data.id, new URL(getRequest().url).origin);
  return readQuickPublic(data.id, data.token);
});

export const downloadQuickV2Report = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => ({ url: await quickReportDownloadUrl(data.id, data.token) }));

export const quickV2OrderCallbackSchema = z.object({ invoice_id: z.string().min(1).max(200) });

export const issueQuickV2Receipt = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => {
  await quickRateLimit(fingerprint(), `ebarimt:${data.id}`, 120);
  const detail = await readQuickPublic(data.id, data.token);
  if (detail.payment_status !== 'PAID' || !detail.payment?.order_id) return { receipt: null, detail };
  const { issueEbarimtForOrder } = await import('./ebarimt.server');
  const receipt = await issueEbarimtForOrder(detail.payment.order_id, { deliver: true });
  return { receipt, detail: await readQuickPublic(data.id, data.token) };
});
