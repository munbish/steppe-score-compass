import { createWorkflow } from '@lovable.dev/workflows-sdk';
import { acquireRecovery, recoverMissingReport, releaseRecovery } from './helpers.server';
import { startRun } from '@lovable.dev/workflows-sdk';
import { quickReportEmail } from '../quick-report-email';

const paidReportRecoveryV1 = createWorkflow({
  id: 'paid-report-recovery',
  version: 'v1',
  description: 'Finds a missing Quick Score PDF with a real confirmed payment and safely attempts to generate it.',
}).handler(async (ctx) => {
  const token = await ctx.uuid({ id: 'recovery-lock-token', meta: { description: 'Creates a stable identifier for this report recovery check.' } });
  const lock = await ctx.step('acquire-recovery-lock', () => acquireRecovery(token), {
    meta: { title: 'Check recovery availability', description: 'Checks whether report recovery is paused, deferred, or already active. Allows only one check at a time and expires an abandoned lock after fifteen minutes.' },
  });
  if (lock.acquired) {
    const result = await ctx.step('recover-missing-report', () => recoverMissingReport(token), {
      timeout: 600000,
      retry: { maxAttempts: 1 },
      meta: { title: 'Recover a paid report', description: `Finds the oldest missing Quick Score report and attempts to save its private downloadable PDF.
- Processes at most one report per check, only for completed Quick Score 2.0 or 2.1 assessments with a real Verify.MN payment confirmed as PAID.
- Leaves Professional assessments, historical versions, unpaid orders, sandbox payments, generated reports, and reports already being generated unchanged.
- Uses existing scores and report generation, without charging the customer, sending email, or issuing receipts; AI generation may consume workspace credits.
- Reuses saved report wording when available; pauses for owner review when an earlier AI attempt has no saved wording or its outcome is uncertain.
- Stops on a generation error; credit or access failures remain paused until reviewed, and rate limits defer work for at least one hour.`, branches: [{ id: 'recovery-available', description: 'Report recovery is not paused, deferred, or already active' }] },
    });
    await ctx.step('release-recovery-lock', () => releaseRecovery(token, result.reason), {
      meta: { title: 'Record the recovery outcome', description: 'Records whether a private PDF was saved, no eligible report was found, or recovery needs review, and releases this check’s lock.', branches: [{ id: 'recovery-available', description: 'Report recovery is not paused, deferred, or already active' }] },
    });
    return result;
  }
  return { status: 'skipped', reason: lock.reason };
});

export const paidReportRecovery = createWorkflow({
  id: 'paid-report-recovery', version: 'v2',
  description: 'Recovers one missing real-paid PDF and dispatches original-verified-recipient email after recovery.',
}).previousVersions([paidReportRecoveryV1]).handler(async (ctx) => {
  const token = await ctx.uuid({ id: 'recovery-lock-token', meta: { description: 'Creates a stable identifier for this report recovery check.' } });
  const lock = await ctx.step('acquire-recovery-lock', () => acquireRecovery(token), {
    meta: { title: 'Check recovery availability', description: 'Allows one recovery check at a time, honors existing credit and access pauses, and expires abandoned locks after fifteen minutes.' },
  });
  if (lock.acquired) {
    const result = await ctx.step('recover-missing-report', () => recoverMissingReport(token), {
      timeout: 600000, retry: { maxAttempts: 1 },
      meta: { title: 'Recover a paid report', description: `Recovers at most one oldest missing real-paid Quick Score 2.0 or 2.1 PDF.
- Preserves Professional, historical, unpaid, mock and generated reports.
- Reuses saved wording and pauses uncertain AI outcomes or provider-access failures instead of repeating inference.
- Uses existing stored scores and private storage; does not charge customers or alter CRM records.`, branches: [{ id: 'recovery-available', description: 'Recovery is not paused, deferred or active elsewhere' }] },
    });
    await ctx.step('release-recovery-lock', () => releaseRecovery(token, result.reason), {
      meta: { title: 'Record recovery outcome', description: 'Records the recovery result and releases the check’s lock.', branches: [{ id: 'recovery-available', description: 'Recovery is not paused, deferred or active elsewhere' }] },
    });
    if (result.status === 'generated' && result.assessmentId) {
      const assessmentId = result.assessmentId;
      await ctx.step('dispatch-recovered-email', () => startRun(quickReportEmail, { assessmentId, resend: false }, { idempotencyKey: `qs-recovery-email:${assessmentId}` }).then(() => ({ requested: true })), {
        meta: { title: 'Check recovered report delivery', description: 'Starts original-recipient delivery for the recovered PDF. The email workflow checks paid ownership and original-email verification and skips already accepted or suppressed sends.', branches: [{ id: 'recovery-available', description: 'Recovery is not paused, deferred or active elsewhere' }, { id: 'report-recovered', description: 'A private PDF was recovered successfully' }] },
      });
    }
    return result;
  }
  return { status: 'skipped', reason: lock.reason };
});