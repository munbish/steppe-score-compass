import { z } from 'zod';
import { hashQuickToken } from './quick-v2.server';
import { sendTemplateEmail } from './email-templates/send-email';
import { EmailAPIError } from '@lovable.dev/email-js';

const ticketSchema = z.object({ id: z.string().uuid(), version: z.string(), emailHash: z.string(), expires: z.number() });
const PUBLIC_ORIGIN = 'https://foodbizscore.com';
async function db() { return (await import('@/integrations/supabase/client.server')).supabaseAdmin; }
async function signingKey() {
  const secret = process.env['QUICK_REPORT_LINK_SECRET'];
  if (!secret) throw new Error('Report link signing is not configured.');
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function reportEmailTicket(id: string, version: string, email: string) {
  const payload = Buffer.from(JSON.stringify({ id, version, emailHash: await hashQuickToken(email), expires: Date.now() + 24 * 60 * 60 * 1000 })).toString('base64url');
  const signature = await crypto.subtle.sign('HMAC', await signingKey(), new TextEncoder().encode(payload));
  return `${payload}.${Buffer.from(signature).toString('base64url')}`;
}
export async function resolveReportEmailTicket(ticket: string) {
  const [payload, signature, extra] = ticket.split('.');
  if (!payload || !signature || extra || ticket.length > 2000) throw new Error('Invalid report link.');
  if (!await crypto.subtle.verify('HMAC', await signingKey(), Buffer.from(signature, 'base64url'), new TextEncoder().encode(payload))) throw new Error('Invalid report link.');
  const data = ticketSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()));
  if (data.expires <= Date.now()) throw new Error('Report link expired.');
  const client = await db();
  const { data: assessment, error } = await client.from('quick_assessments').select('customer_email,report_email_verified_at,payment_status,status')
    .eq('id', data.id).single();
  if (error || !assessment?.customer_email || !assessment.report_email_verified_at || assessment.status !== 'completed' || assessment.payment_status !== 'PAID'
    || await hashQuickToken(assessment.customer_email) !== data.emailHash) throw new Error('Report access denied.');
  const { data: report } = await client.from('quick_report_records').select('report_storage_path').eq('assessment_id', data.id).eq('report_version', data.version).eq('report_status', 'generated').single();
  if (!report?.report_storage_path) throw new Error('Report not ready.');
  const { data: signed, error: signError } = await client.storage.from('quick-reports').createSignedUrl(report.report_storage_path, 60, { download: `food-biz-score-${data.id}.pdf` });
  if (signError || !signed?.signedUrl) throw new Error('Report download unavailable.');
  return signed.signedUrl;
}

export async function requestOriginalEmailVerification(id: string) {
  const client = await db();
  const { data: assessment, error } = await client.from('quick_assessments').select('customer_email,report_email_verified_at,report_email_token_hash,report_email_token_expires_at,report_consent_at').eq('id', id).single();
  if (error || !assessment?.report_consent_at || !z.email().safeParse(assessment.customer_email).success || !assessment.customer_email) throw new Error('Тайлан илгээх имэйл хаяг олдсонгүй.');
  if (assessment.report_email_verified_at) return;
  // Concurrent completion retries cannot replace an already-live verification link.
  if (assessment.report_email_token_hash && assessment.report_email_token_expires_at && Date.parse(assessment.report_email_token_expires_at) > Date.now()) return;
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const hash = await hashQuickToken(token);
  let update = client.from('quick_assessments').update({ report_email_token_hash: hash, report_email_token_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() })
    .eq('id', id).eq('customer_email', assessment.customer_email).is('report_email_verified_at', null);
  update = assessment.report_email_token_hash ? update.eq('report_email_token_hash', assessment.report_email_token_hash) : update.is('report_email_token_hash', null);
  const { data: reserved, error: reserveError } = await update.select('id');
  if (reserveError || !reserved?.length) return;
  try {
    const result = await sendTemplateEmail('quick-email-verification', assessment.customer_email, {
      templateData: { verificationUrl: `${PUBLIC_ORIGIN}/quick/${id}/email#verify=${token}` }, idempotencyKey: `qs-verify:${id}:${hash.slice(0, 16)}`,
    });
    if (!result.sent) throw new Error('Email recipient is suppressed.');
  } catch (error) {
    await client.from('quick_assessments').update({ report_email_token_hash: null, report_email_token_expires_at: null }).eq('id', id).eq('report_email_token_hash', hash);
    throw error;
  }
}

export async function confirmOriginalEmail(id: string, token: string) {
  const client = await db();
  const hash = await hashQuickToken(token);
  const { data, error } = await client.from('quick_assessments').update({ report_email_verified_at: new Date().toISOString(), report_email_token_hash: null, report_email_token_expires_at: null })
    .eq('id', id).eq('report_email_token_hash', hash).gt('report_email_token_expires_at', new Date().toISOString()).select('id,payment_status');
  if (error || !data?.[0]) throw new Error('Баталгаажуулах холбоос хүчингүй эсвэл хугацаа дууссан байна.');
  return data[0];
}

export async function claimReportEmail(id: string, resend: boolean) {
  const client = await db();
  const { data: assessment } = await client.from('quick_assessments').select('report_email_verified_at,customer_email').eq('id', id).single();
  if (!assessment?.customer_email || !assessment.report_email_verified_at) return { status: 'NEEDS_VERIFICATION', sequence: -1 };
  const { data, error } = await client.rpc('claim_quick_report_email', { _assessment_id: id, _resend: resend });
  if (error) throw new Error(error.message.includes('Maximum 3') ? '24 цагийн дотор хамгийн ихдээ 3 удаа дахин илгээнэ.' : 'Имэйл илгээх эрх бэлэн биш байна.');
  if (!data) return { status: 'SKIPPED', sequence: -1 };
  const claim = z.object({ resend_count: z.number().int() }).parse(data);
  return { status: 'CLAIMED', sequence: claim.resend_count };
}

export async function sendClaimedReportEmail(id: string, sequence: number): Promise<{ status: string; retryAfterMs: number }> {
  const client = await db();
  const { data: assessment } = await client.from('quick_assessments').select('customer_email,report_email_verified_at,report_consent_at,payment_status,scoring_version').eq('id', id).single();
  const { data: report } = await client.from('quick_report_records').select('id,report_status,report_storage_path,email_status,email_resend_count,email_attempts').eq('assessment_id', id).eq('report_version', assessment?.scoring_version ?? '').single();
  if (!assessment?.customer_email || !assessment.report_email_verified_at || !assessment.report_consent_at || assessment.payment_status !== 'PAID'
    || !report?.report_storage_path || report.report_status !== 'generated' || report.email_resend_count !== sequence) throw new Error('Verified original recipient and generated paid report required.');
  if (report.email_status === 'SENT') return { status: 'SENT', retryAfterMs: 0 };
  if (['SUPPRESSED', 'BOUNCED'].includes(report.email_status)) return { status: report.email_status, retryAfterMs: 0 };
  if (report.email_status === 'RETRY_PENDING') {
    await client.from('quick_report_records').update({ email_attempts: report.email_attempts + 1 }).eq('id', report.id).eq('email_resend_count', sequence);
  }
  try {
    const ticket = await reportEmailTicket(id, assessment.scoring_version, assessment.customer_email);
    const result = await sendTemplateEmail('quick-report-ready', assessment.customer_email, {
      templateData: { reportUrl: `${PUBLIC_ORIGIN}/api/public/quick/report-download?ticket=${ticket}` },
      idempotencyKey: `qs-email:${report.id}:${sequence}`,
    });
    const status = result.sent ? 'SENT' : 'SUPPRESSED';
    const { error } = await client.from('quick_report_records').update({ email_status: status, email_sent_at: result.sent ? new Date().toISOString() : null,
      email_provider_message_id: result.sent ? result.messageId ?? null : null, email_last_error: result.sent ? null : 'recipient_suppressed', email_lease_expires_at: null })
      .eq('id', report.id).eq('email_resend_count', sequence);
    if (error) throw new Error('Could not persist provider acceptance.');
    return { status, retryAfterMs: 0 };
  } catch (error) {
    await client.from('quick_report_records').update({ email_status: 'RETRY_PENDING', email_last_error: 'Email send failed; PDF preserved.', email_lease_expires_at: null })
      .eq('id', report.id).eq('email_resend_count', sequence).neq('email_status', 'SENT');
    if (error instanceof EmailAPIError && error.status === 429) return { status: 'RATE_LIMITED', retryAfterMs: Math.max(60, error.retryAfterSeconds ?? 60) * 1000 };
    throw error;
  }
}

export async function markReportEmailFailed(id: string, sequence: number) {
  const client = await db();
  const { error } = await client.from('quick_report_records').update({ email_status: 'FAILED', email_lease_expires_at: null, email_last_error: 'Email retry attempts exhausted; private PDF preserved.' })
    .eq('assessment_id', id).eq('email_resend_count', sequence).eq('email_status', 'RETRY_PENDING');
  if (error) throw new Error('Could not persist email failure.');
  return { status: 'FAILED' };
}