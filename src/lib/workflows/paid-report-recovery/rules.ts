export const REPORT_RECOVERY_LIMIT = 1;

export function isRecoverableReport(report: { report_status: string; report_content: unknown; generation_attempts: number }) {
  // Never replay an interrupted/ambiguous AI request without owner review.
  return report.report_status === 'pending' && report.generation_attempts === 0
    || report.report_status === 'failed' && report.report_content !== null;
}

export function recoveryFailure(error: unknown): { reason: string; deferred: boolean } {
  const source = error instanceof Error && error.cause ? error.cause : error;
  if (typeof source === 'object' && source !== null && 'httpStatus' in source) {
    if (source.httpStatus === 429) return { reason: 'Rate limit: deferred until the next hourly check.', deferred: true };
    if (source.httpStatus === 402) return { reason: 'Paused: restore AI credits before resuming report recovery.', deferred: false };
    if (source.httpStatus === 403) return { reason: 'Paused: restore provider access before resuming report recovery.', deferred: false };
  }
  return { reason: 'Paused: report generation failed or its outcome is uncertain; review before retrying.', deferred: false };
}