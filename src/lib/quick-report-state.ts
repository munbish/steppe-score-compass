export const REPORT_STALE_MS = 15 * 60 * 1000;

/** An interrupted request must not leave the customer looking at an endless spinner. */
export function reportIsStale(status: string, updatedAt: string, now = Date.now()) {
  return status === 'generating' && Number.isFinite(Date.parse(updatedAt)) && now - Date.parse(updatedAt) >= REPORT_STALE_MS;
}

export function reportRunKey(id: string, retryAttempt?: number) {
  return retryAttempt === undefined ? `qs-report:${id}` : `qs-retry:${id}:${retryAttempt}`;
}