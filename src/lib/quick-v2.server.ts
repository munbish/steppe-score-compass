import { quickV2PublicDetailSchema, type QuickV2PublicDetail } from './quick-v2';
import { checkQPayPayment, createQPayInvoice, type QPayConfig } from './qpay.server';
import { reportIsStale } from './quick-report-state';

async function admin() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}
export async function hashQuickToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
export async function quickRateLimit(fingerprint: string, action: string, limit: number, windowSeconds = 3600) {
  const key = await hashQuickToken(`${action}:${fingerprint}`);
  const client = await admin();
  const { data, error } = await client.rpc('quick_public_rate_limit', { _key: key, _limit: limit, _window_seconds: windowSeconds });
  if (error || !data) throw new Error('Хүсэлт хэтэрсэн. Түр хүлээгээд дахин оролдоно уу.');
}
export async function readQuickPublic(id: string, token: string): Promise<QuickV2PublicDetail> {
  const tokenHash = await hashQuickToken(token);
  const client = await admin();
  const { data, error } = await client.rpc('get_quick_public_assessment', { _id: id, _token_hash: tokenHash });
  if (error || !data) throw new Error('Үнэлгээ олдсонгүй эсвэл үргэлжлүүлэх холбоос хүчингүй байна.');
  const detail = quickV2PublicDetailSchema.parse(data);
  const [assessmentEmail, reportEmail] = await Promise.all([
    client.from('quick_assessments').select('report_email_verified_at').eq('id', id).single(),
    client.from('quick_report_records').select('email_status,email_sent_at,email_resend_count').eq('assessment_id', id).eq('report_version', detail.scoring_version).maybeSingle(),
  ]);
  if (assessmentEmail.error || reportEmail.error) throw new Error('Тайлангийн илгээлтийн төлөв уншигдсангүй.');
  detail.email = { verified: Boolean(assessmentEmail.data?.report_email_verified_at), status: reportEmail.data?.email_status ?? 'NOT_QUEUED',
    sent_at: reportEmail.data?.email_sent_at ?? null, resend_count: reportEmail.data?.email_resend_count ?? 0 };
  if (detail.report?.status === 'generating') {
    const { data: report, error: reportError } = await client.from('quick_report_records').select('updated_at')
      .eq('assessment_id', id).eq('report_version', detail.scoring_version).single();
    if (reportError) throw new Error('Тайлангийн төлөв уншигдсангүй.');
    if (report && reportIsStale(detail.report.status, report.updated_at)) detail.report.status = 'interrupted';
  }
  return detail;
}
export async function createQuickInvoiceForAssessment(id: string, token: string, origin: string, config: QPayConfig) {
  let detail = await readQuickPublic(id, token);
  if (detail.status !== 'completed' || !detail.payment) throw new Error('Үнэлгээг дуусгасны дараа төлбөрийн нэхэмжлэл үүсгэнэ.');
  if (detail.payment.payment_id) return detail;
  const invoice = await createQPayInvoice(config, {
    orderId: detail.payment.order_id,
    amount: detail.payment.amount,
    description: `FOOD BIZ SCORE тайлан ${detail.payment.order_id.slice(0, 8)}`,
    callbackUrl: `${new URL('/api/public/qpay/callback', origin).toString()}?order=${encodeURIComponent(detail.payment.order_id)}`,
  });
  const client = await admin();
  const { error } = await client.from('payments').insert({
    organization_id: null,
    order_id: detail.payment.order_id,
    amount: detail.payment.amount,
    currency: detail.payment.currency,
    status: 'PENDING',
    provider: invoice.provider,
    provider_status: 'PENDING',
    provider_reference: invoice.reference,
    invoice_payload: invoice.payload,
    expires_at: invoice.expiresAt,
  });
  if (error && error.code !== '23505') throw new Error('Төлбөрийн нэхэмжлэл хадгалагдсангүй. Дахин оролдоно уу.');
  detail = await readQuickPublic(id, token);
  if (!detail.payment?.payment_id) throw new Error('Төлбөрийн мэдээлэл уншигдсангүй.');
  return detail;
}
export async function verifyQuickPaymentByAccess(id: string, token: string, config: QPayConfig) {
  const detail = await readQuickPublic(id, token);
  if (detail.payment_status === 'PAID') return detail;
  if (!detail.payment?.payment_id || !detail.payment.provider_reference || !detail.payment.provider) throw new Error('Төлбөрийн нэхэмжлэл үүсээгүй байна.');
  let result: { status: string; verified: boolean };
  if (detail.payment.provider === 'mock') {
    const client = await admin();
    const { data, error } = await client.from('payments').select('provider_status').eq('id', detail.payment.payment_id).eq('provider', 'mock').single();
    if (error || !data) throw new Error('Туршилтын төлбөрийн төлөв уншигдсангүй.');
    result = { status: data.provider_status ?? 'PENDING', verified: data.provider_status === 'PAID' };
  } else {
    result = await checkQPayPayment(config, detail.payment.provider_reference, detail.payment.amount);
  }
  const client = await admin();
  const { error } = await client.rpc('record_quick_payment_verification', { _payload: {
    order_id: detail.payment.order_id,
    provider_reference: detail.payment.provider_reference,
    provider_status: result.status,
    verified: result.verified,
  } });
  if (error) throw new Error('Төлбөрийн баталгаажуулалт хадгалагдсангүй.');
  return readQuickPublic(id, token);
}
export async function approveQuickMockByAccess(id: string, token: string) {
  const detail = await readQuickPublic(id, token);
  if (detail.payment?.provider !== 'mock' || !detail.payment.payment_id) throw new Error('Зөвхөн тодорхой тэмдэглэлтэй туршилтын нэхэмжлэлд энэ үйлдэл хүрээлэгдэнэ.');
  const client = await admin();
  const { error } = await client.from('payments').update({ provider_status: 'PAID', updated_at: new Date().toISOString() }).eq('id', detail.payment.payment_id).eq('provider', 'mock').eq('status', 'PENDING');
  if (error) throw new Error('Туршилтын төлбөр баталгаажсангүй.');
}
export async function quickReportDownloadUrl(id: string, token: string) {
  const detail = await readQuickPublic(id, token);
  if (detail.payment_status !== 'PAID' || detail.report?.status !== 'generated') throw new Error('Тайлан татах эрх үүсээгүй байна.');
  const client = await admin();
  const { data: report, error } = await client.from('quick_report_records').select('report_storage_path').eq('assessment_id', id).eq('report_version', detail.scoring_version).eq('report_status', 'generated').single();
  if (error || !report?.report_storage_path) throw new Error('Тайлан олдсонгүй.');
  const { data, error: signError } = await client.storage.from('quick-reports').createSignedUrl(report.report_storage_path, 60, { download: `food-biz-score-${id}.pdf` });
  if (signError || !data?.signedUrl) throw new Error('Тайлангийн татах холбоос үүсгэсэнгүй.');
  return data.signedUrl;
}
