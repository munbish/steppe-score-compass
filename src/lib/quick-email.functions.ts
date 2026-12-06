import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { startRun } from '@lovable.dev/workflows-sdk';
import { quickV2AccessSchema } from './quick-v2';
import { quickRateLimit, readQuickPublic } from './quick-v2.server';
import { confirmOriginalEmail, requestOriginalEmailVerification } from './quick-email.server';
import { quickReportEmail } from './workflows/quick-report-email';

export const requestQuickEmailVerification = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => {
  await readQuickPublic(data.id, data.token);
  await quickRateLimit(data.id, 'email-verification', 3, 86400);
  await requestOriginalEmailVerification(data.id);
  return { requested: true };
});
export const verifyQuickOriginalEmail = createServerFn({ method: 'POST' }).inputValidator(z.object({ id: z.string().uuid(), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })).handler(async ({ data }) => {
  await quickRateLimit(data.id, 'email-confirm', 20);
  const assessment = await confirmOriginalEmail(data.id, data.token);
  if (assessment.payment_status === 'PAID') await startRun(quickReportEmail, { assessmentId: data.id, resend: false }, { idempotencyKey: `qs-verified-email:${data.id}` });
  return { verified: true };
});
export const resendQuickReportEmail = createServerFn({ method: 'POST' }).inputValidator(quickV2AccessSchema).handler(async ({ data }) => {
  const detail = await readQuickPublic(data.id, data.token);
  if (detail.payment_status !== 'PAID' || detail.report?.status !== 'generated' || !detail.email?.verified) throw new Error('Бэлэн тайлан болон баталгаажсан имэйл шаардлагатай.');
  await quickRateLimit(data.id, 'email-resend', 3, 86400);
  await startRun(quickReportEmail, { assessmentId: data.id, resend: true }, { idempotencyKey: `qs-resend:${data.id}:${detail.email.resend_count}` });
  return readQuickPublic(data.id, data.token);
});