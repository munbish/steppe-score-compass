import { createWorkflow } from '@lovable.dev/workflows-sdk';
import { z } from 'zod';
import { preparePaidReport } from './helpers.server';
import { claimReportEmail, sendClaimedReportEmail, markReportEmailFailed } from '@/lib/quick-email.server';

export const quickReportDelivery = createWorkflow({
  id: 'quick-report-delivery',
  version: 'v1',
  description: 'Prepares a private Quick Score PDF after real payment and emails it to the original verified recipient, independently of the browser.',
  input: z.object({ assessmentId: z.string().uuid(), retry: z.boolean() }),
}).handler(async (ctx) => {
  const report = await ctx.step('prepare-paid-pdf', () => preparePaidReport(ctx.input.assessmentId, ctx.input.retry), {
    timeout: 600000,
    retry: { maxAttempts: 1 },
    meta: { title: 'Prepare the paid PDF', description: `Saves the customer’s private Mongolian Quick Score PDF without requiring an open browser.
- Requires a completed 15-question assessment and a real QPay payment recorded as PAID.
- Preserves stored scores, six categories, historical assessments and existing generated PDFs.
- Reuses saved report wording; does not automatically repeat an interrupted or uncertain AI request.
- Only an explicit customer or administrator retry may reclaim processing abandoned for fifteen minutes.
- AI generation may consume workspace credits; email is handled separately after the PDF is saved.` },
  });
  const claim = await ctx.step('reserve-original-recipient', () => claimReportEmail(ctx.input.assessmentId, false), {
    meta: { title: 'Check the original recipient', description: 'Reserves one automatic email only after the original saved customer address is verified and the paid PDF exists. Skips missing, unverified, suppressed or already accepted sends.' },
  });
  if (claim.status === 'CLAIMED') {
    let failed = false;
    let sent: { status: string; retryAfterMs: number } = { status: 'FAILED', retryAfterMs: 0 };
    try {
      sent = await ctx.step('email-paid-pdf', () => sendClaimedReportEmail(ctx.input.assessmentId, claim.sequence), {
      retry: { maxAttempts: 3, backoff: 'exponential', baseMs: 60000 },
      meta: { title: 'Send the report email', description: 'Emails the original verified recipient a private 24-hour access link, issuing only 60-second storage downloads. Records provider acceptance, reuses the saved PDF and a stable send identity, and respects suppression.', branches: [{ id: 'recipient-ready', description: 'The original verified recipient is eligible for one automatic email' }] },
    });
    } catch { failed = true; }
    if (failed) {
      return await ctx.step('record-email-failure', () => markReportEmailFailed(ctx.input.assessmentId, claim.sequence), { meta: { title: 'Record email failure', description: 'Records exhausted email attempts without deleting or regenerating the private PDF. A verified customer or administrator can request a controlled resend.', branches: [{ id: 'recipient-claimed', description: 'An email send was reserved' }, { id: 'email-attempts-failed', description: 'Email send attempts were exhausted' }] } });
    }
    if (sent.status === 'RATE_LIMITED') {
      await ctx.sleep(sent.retryAfterMs, { id: 'respect-email-rate-limit', meta: { description: 'Waits at least the email provider’s requested delay before retrying the same send.', branches: [{ id: 'recipient-claimed', description: 'An email send was reserved' }, { id: 'email-rate-limit', description: 'The email provider requested a delay' }] } });
      return await ctx.step('send-after-rate-limit', () => sendClaimedReportEmail(ctx.input.assessmentId, claim.sequence), { retry: { maxAttempts: 1 }, meta: { title: 'Retry the deferred email', description: 'Retries the same reserved email after the provider’s delay, using the same recipient, PDF and send identity. Leaves failures visible for controlled recovery.', branches: [{ id: 'recipient-claimed', description: 'An email send was reserved' }, { id: 'email-rate-limit', description: 'The email provider requested a delay' }] } });
    }
    return sent;
  }
  return { ...report, email: claim.status };
});