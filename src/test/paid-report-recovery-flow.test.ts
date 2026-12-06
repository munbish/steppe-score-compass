import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ query: vi.fn(), filters: vi.fn(), generate: vi.fn(), rpc: vi.fn() }));
vi.mock('@/lib/quick-report.server', () => ({ generateQuickReportForAssessment: mocks.generate }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: (table: string) => {
    const chain = {
      select: () => chain,
      update: () => chain,
      eq: (key: string, value: unknown) => { mocks.filters(table, key, value); return chain; },
      in: (key: string, value: unknown) => { mocks.filters(table, key, value); return chain; },
      is: (key: string, value: unknown) => { mocks.filters(table, key, value); return chain; },
      order: () => chain,
      limit: (value: number) => { mocks.filters(table, 'limit', value); return chain; },
      single: () => mocks.query(table),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(mocks.query(table)).then(resolve),
    };
    return chain;
  },
} }));

import { acquireRecovery, recoverMissingReport, releaseRecovery } from '@/lib/workflows/paid-report-recovery/helpers.server';

const report = { assessment_id: 'test-assessment', report_version: 'quick-2.1', report_status: 'pending', report_content: null, generation_attempts: 0, quick_assessments: { scoring_version: 'quick-2.1' } };
const control = { lease_token: 'test-token', lease_expires_at: '2099-01-01T00:00:00Z', paused_reason: null };
beforeEach(() => { vi.clearAllMocks(); mocks.generate.mockResolvedValue(undefined); });

describe('paid report workflow operations', () => {
  it('finds a real paid report, generates it, verifies storage, and releases its lease', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.query.mockResolvedValueOnce({ data: control, error: null })
      .mockResolvedValueOnce({ data: control, error: null })
      .mockResolvedValueOnce({ data: [report], error: null })
      .mockResolvedValueOnce({ data: { report_status: 'generated', report_storage_path: 'private/report.pdf' }, error: null })
      .mockResolvedValueOnce({ error: null });
    expect((await acquireRecovery('test-token')).acquired).toBe(true);
    const result = await recoverMissingReport('test-token');
    expect(result.status).toBe('generated');
    expect(mocks.generate).toHaveBeenCalledWith('test-assessment', 'https://foodbizscore.com');
    expect(mocks.filters).toHaveBeenCalledWith('quick_report_records', 'quick_assessments.orders.payments.provider', 'qpay');
    expect(mocks.filters).toHaveBeenCalledWith('quick_report_records', 'quick_assessments.orders.payments.provider_status', 'PAID');
    expect(mocks.filters).toHaveBeenCalledWith('quick_report_records', 'quick_assessments.orders.status', 'PAID');
    expect(mocks.filters).toHaveBeenCalledWith('quick_report_records', 'quick_assessments.orders.service', 'FOOD BIZ SCORE Quick Assessment Report');
    expect(mocks.filters).toHaveBeenCalledWith('quick_report_records', 'limit', 1);
    await releaseRecovery('test-token', result.reason);
    expect(mocks.filters).toHaveBeenCalledWith('quick_report_recovery_controls', 'lease_token', 'test-token');
  });
  it('does not generate when recovery is paused', async () => {
    mocks.query.mockResolvedValueOnce({ data: { ...control, paused_reason: 'Restore provider access' }, error: null });
    expect((await recoverMissingReport('test-token')).status).toBe('skipped');
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it('does not generate without owning the lease', async () => {
    mocks.query.mockResolvedValueOnce({ data: { ...control, lease_token: 'another-run' }, error: null });
    expect((await recoverMissingReport('test-token')).status).toBe('skipped');
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it('records a pause rather than repeating an uncertain previous AI call', async () => {
    mocks.query.mockResolvedValueOnce({ data: control, error: null })
      .mockResolvedValueOnce({ data: [{ ...report, report_status: 'failed', generation_attempts: 1 }], error: null })
      .mockResolvedValueOnce({ error: null });
    expect((await recoverMissingReport('test-token')).status).toBe('paused');
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it('does not claim success when a generated report has no stored file', async () => {
    mocks.query.mockResolvedValueOnce({ data: control, error: null })
      .mockResolvedValueOnce({ data: [report], error: null })
      .mockResolvedValueOnce({ data: { report_status: 'generated', report_storage_path: null }, error: null })
      .mockResolvedValueOnce({ error: null });
    expect((await recoverMissingReport('test-token')).status).toBe('paused');
  });
});