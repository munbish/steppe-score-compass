import { createWorkflow } from '@lovable.dev/workflows-sdk';
import { z } from 'zod';
import { claimReportEmail, sendClaimedReportEmail, markReportEmailFailed } from '@/lib/quick-email.server';

export const quickReportEmail = createWorkflow({ id: 'quick-report-email', version: 'v1',
  description: 'Emails an existing private paid report to its original verified recipient, without regenerating the PDF.',
  input: z.object({ assessmentId: z.string().uuid(), resend: z.boolean() }),
}).handler(async (ctx) => {
  const claim = await ctx.step('reserve-report-email', () => claimReportEmail(ctx.input.assessmentId, ctx.input.resend), {
    meta: { title: 'Reserve the report email', description: `Checks original-recipient verification, paid access and the existing private PDF before reserving one send.
- Sends nothing for missing or unverified email, already accepted automatic sends, suppressed recipients or another active send.
- Allows at most three customer resend requests per assessment in 24 hours.
- Stores no customer email or download credential in workflow results.` },
  });
  if (claim.status === 'CLAIMED') {
    let failed = false;
    let sent: { status: string; retryAfterMs: number } = { status: 'FAILED', retryAfterMs: 0 };
    try {
      sent = await ctx.step('send-existing-report', () => sendClaimedReportEmail(ctx.input.assessmentId, claim.sequence), {
      retry: { maxAttempts: 3, backoff: 'exponential', baseMs: 60000 },
      meta: { title: 'Email the private report', description: `Sends the original verified customer a branded Mongolian email with a private report link.
- Marks SENT only after provider acceptance; records the provider reference and preserves the PDF on failure.
- Uses one stable send identity for all retries and never regenerates the PDF.
- The email access link lasts 24 hours and each actual storage download link lasts 60 seconds.
- Respects suppression and records acceptance, not confirmed inbox delivery.`, branches: [{ id: 'email-reserved', description: 'An eligible email send was reserved' }] },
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
  return claim;
});