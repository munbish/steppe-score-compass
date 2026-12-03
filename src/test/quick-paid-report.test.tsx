import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QuickV2PublicDetail } from '@/lib/quick-v2';

const calls = vi.hoisted(() => ({ read: vi.fn(), definitions: vi.fn(), generate: vi.fn(), download: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock('@/components/app-shell', () => ({ Brand: () => null }));
vi.mock('@/components/quick-start-button', () => ({ QuickStartButton: () => null }));
vi.mock('@/components/quick-phone-gate', () => ({ QuickPhoneGate: () => null }));
vi.mock('@/lib/quick-v2.functions', () => ({
  getQuickV2Assessment: calls.read, getQuickV2Definitions: calls.definitions,
  generateQuickV2Report: calls.generate, downloadQuickV2Report: calls.download,
  approveQuickV2MockPayment: vi.fn(), completeQuickV2Assessment: vi.fn(),
  createQuickV2Invoice: vi.fn(), saveQuickV2Answer: vi.fn(), verifyQuickV2Payment: vi.fn(),
}));
import { QuickV2Flow } from '@/components/quick-v2-flow';

const id = 'adc1a0ad-89df-45b8-8ef5-5fbbafc9dded';
const token = 'A'.repeat(43);
const detail: QuickV2PublicDetail = {
  id, scoring_version: 'quick-2.1', status: 'completed', current_question: 15,
  business_type: 'restaurant_cafe', business_name: 'Тест кафе', customer_name: 'Тест',
  customer_email: 'customer@example.com', customer_phone: '99112233', verified_phone: '99112233',
  language: 'mn', payment_status: 'PAID', resume_expires_at: '2027-01-01T00:00:00Z',
  completed_at: '2026-12-03T09:00:00Z', answers: [], payment: null,
  result: { total_score: 57, maturity_level: 'QUICK_STABLE', category_scores: {}, calculated_at: '2026-12-03T09:00:00Z' },
  report: { status: 'pending', generated_at: null, attempts: 0 },
};
afterEach(() => { cleanup(); sessionStorage.clear(); vi.restoreAllMocks(); vi.resetAllMocks(); });
describe('paid Quick Score PDF flow', () => {
  it('automatically prepares the PDF after PAID and allows its private download when ready', async () => {
    sessionStorage.setItem(`foodbiz-quick-${id}`, token);
    calls.read.mockResolvedValue(detail);
    calls.definitions.mockResolvedValue({ categories: [], criteria: [] });
    let finish: ((value: QuickV2PublicDetail) => void) | undefined;
    calls.generate.mockImplementation(() => new Promise<QuickV2PublicDetail>((resolve) => { finish = resolve; }));
    calls.download.mockResolvedValue({ url: 'https://example.com/private-report.pdf' });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<QuickV2Flow id={id} />);
    await waitFor(() => expect(calls.generate).toHaveBeenCalledWith({ data: { id, token } }));
    expect(screen.getByRole('button', { name: /PDF тайлан/ })).toBeDisabled();
    await act(async () => { finish?.({ ...detail, report: { status: 'generated', generated_at: '2026-12-03T09:01:00Z', attempts: 1 } }); });
    const button = screen.getByRole('button', { name: /PDF тайлан татах/ });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(calls.download).toHaveBeenCalledWith({ data: { id, token } }));
  });
  it('never starts PDF preparation for an unpaid assessment', async () => {
    sessionStorage.setItem(`foodbiz-quick-${id}`, token);
    calls.read.mockResolvedValue({ ...detail, payment_status: 'PENDING' });
    calls.definitions.mockResolvedValue({ categories: [], criteria: [] });
    render(<QuickV2Flow id={id} />);
    await waitFor(() => expect(calls.read).toHaveBeenCalled());
    await act(async () => {});
    expect(calls.generate).not.toHaveBeenCalled();
    expect(calls.download).not.toHaveBeenCalled();
  });
});