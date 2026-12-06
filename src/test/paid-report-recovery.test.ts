import { describe, expect, it } from 'vitest';
import { isRecoverableReport, recoveryFailure, REPORT_RECOVERY_LIMIT } from '@/lib/workflows/paid-report-recovery/rules';

describe('paid report recovery safety', () => {
  it('bounds each run to one report', () => { expect(REPORT_RECOVERY_LIMIT).toBe(1); });
  it('can generate a never-attempted pending report', () => { expect(isRecoverableReport({ report_status: 'pending', report_content: null, generation_attempts: 0 })).toBe(true); });
  it('can reuse saved wording after a PDF failure', () => { expect(isRecoverableReport({ report_status: 'failed', report_content: { executive_summary: 'saved' }, generation_attempts: 1 })).toBe(true); });
  it('does not blindly repeat an ambiguous earlier AI attempt', () => { expect(isRecoverableReport({ report_status: 'failed', report_content: null, generation_attempts: 1 })).toBe(false); });
  it('leaves completed reports untouched', () => { expect(isRecoverableReport({ report_status: 'generated', report_content: {}, generation_attempts: 1 })).toBe(false); });
  it('leaves active reports untouched', () => { expect(isRecoverableReport({ report_status: 'generating', report_content: null, generation_attempts: 1 })).toBe(false); });
  it('pauses on insufficient credits', () => { expect(recoveryFailure(new Error('safe', { cause: { httpStatus: 402 } }))).toEqual({ deferred: false, reason: 'Paused: restore AI credits before resuming report recovery.' }); });
  it('pauses on provider denial', () => { expect(recoveryFailure({ httpStatus: 403 }).deferred).toBe(false); });
  it('defers rate limits rather than immediately retrying', () => { expect(recoveryFailure({ httpStatus: 429 }).deferred).toBe(true); });
  it('pauses unknown outcomes', () => { expect(recoveryFailure(new Error('network failure')).deferred).toBe(false); });
});