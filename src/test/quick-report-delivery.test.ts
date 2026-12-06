import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reportIsStale, reportRunKey } from '@/lib/quick-report-state';

const mocks = vi.hoisted(() => ({ read: vi.fn(), generate: vi.fn(), send: vi.fn(), rpc: vi.fn(), writes: vi.fn() }));
vi.mock('@/lib/quick-report.server', () => ({ generateQuickReportForAssessment: mocks.generate }));
vi.mock('@/lib/email-templates/send-email', () => ({ sendTemplateEmail: mocks.send }));
vi.mock('@/lib/quick-v2.server', () => ({ hashQuickToken: async (value: string) => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Buffer.from(hash).toString('hex');
} }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: (table: string) => {
    let write = false;
    const chain = { select: () => chain, update: (value: unknown) => { write = true; mocks.writes(table, value); return chain; },
      eq: () => chain, neq: () => chain, in: () => chain, is: () => chain, lt: () => chain, gt: () => chain, order: () => chain, limit: () => chain,
      single: () => mocks.read(table),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(write ? { data: [{ id: 'claimed' }], error: null } : mocks.read(table)).then(resolve),
    }; return chain;
  },
  storage: { from: () => ({ createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: 'https://example.com/private.pdf' }, error: null }) }) },
} }));
import { preparePaidReport } from '@/lib/workflows/quick-report-delivery/helpers.server';
import { claimReportEmail, reportEmailTicket, resolveReportEmailTicket, sendClaimedReportEmail } from '@/lib/quick-email.server';
import { quickV2ContactSchema } from '@/lib/quick-v2';
import { EmailAPIError } from '@lovable.dev/email-js';

const id = '54b6b066-1bc5-4859-ae6f-34a9f403209a';
const paid = { status: 'completed', payment_status: 'PAID', scoring_version: 'quick-2.1' };
const realPayment = { status: 'PAID', payments: [{ provider: 'qpay', status: 'PAID', provider_status: 'PAID' }] };
const assessmentEmail = { ...paid, customer_email: 'original@example.com', report_email_verified_at: '2026-12-06T10:00:00Z', report_consent_at: '2026-12-06T09:00:00Z' };
const report = { id, report_status: 'generated', report_storage_path: 'private.pdf', email_status: 'SENDING', email_resend_count: 0, email_attempts: 1 };
beforeEach(() => { vi.clearAllMocks(); process.env['QUICK_REPORT_LINK_SECRET'] = 'test-only-key-not-a-production-secret'; mocks.send.mockResolvedValue({ sent: true, messageId: 'provider-1' }); });

describe('durable report safety', () => {
  it('detects abandoned processing after exactly fifteen minutes', () => { expect(reportIsStale('generating', new Date(0).toISOString(), 899999)).toBe(false); expect(reportIsStale('generating', new Date(0).toISOString(), 900000)).toBe(true); });
  it('leaves completed PDF status untouched', () => { expect(reportIsStale('generated', new Date(0).toISOString(), 9000000)).toBe(false); });
  it('uses one stable event key for duplicate callbacks', () => { expect(reportRunKey(id)).toBe(`qs-report:${id}`); expect(reportRunKey(id, 1)).toBe(`qs-retry:${id}:1`); });
  it('never generates before PAID', async () => { mocks.read.mockResolvedValueOnce({ data: { ...paid, payment_status: 'PENDING' }, error: null }); await expect(preparePaidReport(id, false)).rejects.toThrow(); expect(mocks.generate).not.toHaveBeenCalled(); });
  it('rejects mock payment as a real-payment entitlement', async () => { mocks.read.mockResolvedValueOnce({ data: paid }).mockResolvedValueOnce({ data: [{ ...realPayment, payments: [{ provider: 'mock', status: 'PAID', provider_status: 'PAID' }] }] }); await expect(preparePaidReport(id, false)).rejects.toThrow(); expect(mocks.generate).not.toHaveBeenCalled(); });
  it('never regenerates a saved valid PDF', async () => { mocks.read.mockResolvedValueOnce({ data: paid }).mockResolvedValueOnce({ data: [realPayment] }).mockResolvedValueOnce({ data: report }); expect(await preparePaidReport(id, false)).toEqual({ status: 'generated' }); expect(mocks.generate).not.toHaveBeenCalled(); });
  it('generates a pending real-paid report independently of the browser', async () => { mocks.read.mockResolvedValueOnce({ data: paid }).mockResolvedValueOnce({ data: [realPayment] }).mockResolvedValueOnce({ data: { ...report, report_status: 'pending', report_storage_path: null } }); await preparePaidReport(id, false); expect(mocks.generate).toHaveBeenCalledWith(id, 'https://foodbizscore.com'); });
  it('never automatically replays an uncertain AI outcome', async () => { mocks.read.mockResolvedValueOnce({ data: paid }).mockResolvedValueOnce({ data: [realPayment] }).mockResolvedValueOnce({ data: { ...report, report_status: 'failed', report_content: null } }); await expect(preparePaidReport(id, false)).rejects.toThrow(/uncertain/); expect(mocks.generate).not.toHaveBeenCalled(); });
});
describe('original verified recipient and private delivery', () => {
  it('validates the originally submitted email format', () => { const value = { id, token: 'A'.repeat(43), customer_name: 'Test', business_name: 'Test business', customer_email: 'original@example.com', customer_phone: '', privacy_accepted: true, report_accepted: true }; expect(quickV2ContactSchema.safeParse(value).success).toBe(true); expect(quickV2ContactSchema.safeParse({ ...value, customer_email: 'not-an-email' }).success).toBe(false); });
  it('does not send to an unverified original email', async () => { mocks.read.mockResolvedValueOnce({ data: { ...assessmentEmail, report_email_verified_at: null } }); expect((await claimReportEmail(id, false)).status).toBe('NEEDS_VERIFICATION'); expect(mocks.rpc).not.toHaveBeenCalled(); expect(mocks.send).not.toHaveBeenCalled(); });
  it('handles missing email without claiming success', async () => { mocks.read.mockResolvedValueOnce({ data: { ...assessmentEmail, customer_email: null } }); expect((await claimReportEmail(id, false)).status).toBe('NEEDS_VERIFICATION'); expect(mocks.send).not.toHaveBeenCalled(); });
  it('uses the original trusted email and a stable provider key', async () => { mocks.read.mockResolvedValueOnce({ data: assessmentEmail }).mockResolvedValueOnce({ data: report }); expect((await sendClaimedReportEmail(id, 0)).status).toBe('SENT'); expect(mocks.send).toHaveBeenCalledWith('quick-report-ready', 'original@example.com', expect.objectContaining({ idempotencyKey: `qs-email:${id}:0` })); expect(mocks.writes).toHaveBeenCalledWith('quick_report_records', expect.objectContaining({ email_status: 'SENT', email_provider_message_id: 'provider-1' })); });
  it('never duplicates an accepted send on refresh', async () => { mocks.read.mockResolvedValueOnce({ data: assessmentEmail }).mockResolvedValueOnce({ data: { ...report, email_status: 'SENT' } }); await sendClaimedReportEmail(id, 0); expect(mocks.send).not.toHaveBeenCalled(); });
  it('preserves the PDF when the email provider times out', async () => { mocks.read.mockResolvedValueOnce({ data: assessmentEmail }).mockResolvedValueOnce({ data: report }); mocks.send.mockRejectedValue(new Error('provider timeout')); await expect(sendClaimedReportEmail(id, 0)).rejects.toThrow(); expect(mocks.writes).toHaveBeenCalledWith('quick_report_records', expect.objectContaining({ email_status: 'RETRY_PENDING' })); expect(mocks.generate).not.toHaveBeenCalled(); });
  it('never retries around suppression', async () => { mocks.read.mockResolvedValueOnce({ data: assessmentEmail }).mockResolvedValueOnce({ data: report }); mocks.send.mockResolvedValue({ sent: false, reason: 'recipient_suppressed' }); expect((await sendClaimedReportEmail(id, 0)).status).toBe('SUPPRESSED'); });
  it('honors the provider rate-limit delay', async () => { mocks.read.mockResolvedValueOnce({ data: assessmentEmail }).mockResolvedValueOnce({ data: report }); mocks.send.mockRejectedValue(new EmailAPIError(429, 'rate limited', 180)); expect(await sendClaimedReportEmail(id, 0)).toEqual({ status: 'RATE_LIMITED', retryAfterMs: 180000 }); });
  it('rejects tampered report access tickets', async () => { const ticket = await reportEmailTicket(id, 'quick-2.1', 'original@example.com'); await expect(resolveReportEmailTicket(ticket + 'x')).rejects.toThrow(); });
  it('rejects an expired report access ticket', async () => { const ticket = await reportEmailTicket(id, 'quick-2.1', 'original@example.com'); vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 86400001); await expect(resolveReportEmailTicket(ticket)).rejects.toThrow(/expired/); vi.restoreAllMocks(); });
  it('rejects a ticket for another customer', async () => { const ticket = await reportEmailTicket(id, 'quick-2.1', 'another@example.com'); mocks.read.mockResolvedValueOnce({ data: assessmentEmail }); await expect(resolveReportEmailTicket(ticket)).rejects.toThrow(/denied/); });
  it('issues only a 60-second private download after verified ownership', async () => { const ticket = await reportEmailTicket(id, 'quick-2.1', 'original@example.com'); mocks.read.mockResolvedValueOnce({ data: assessmentEmail }).mockResolvedValueOnce({ data: report }); expect(await resolveReportEmailTicket(ticket)).toBe('https://example.com/private.pdf'); });
});