import { startRun } from '@lovable.dev/workflows-sdk';
import { quickReportDelivery } from './workflows/quick-report-delivery';
import { reportRunKey } from './quick-report-state';

export async function startQuickReportJob(id: string, retryAttempt?: number) {
  const run = await startRun(quickReportDelivery, { assessmentId: id, retry: retryAttempt !== undefined }, {
    idempotencyKey: reportRunKey(id, retryAttempt),
  });
  return { runId: run.runId };
}