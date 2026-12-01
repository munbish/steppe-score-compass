import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({ availability: vi.fn(), begin: vi.fn(), check: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/verify-mn.functions', () => ({
  getVerifyAvailability: calls.availability, beginQuickPhoneVerification: calls.begin, checkQuickPhoneVerification: calls.check,
}));
import { QuickPhoneVerification } from '@/components/quick-phone-verification';

const props = { id: 'f404cd41-e41c-4a69-a71b-57f7734d9463', token: 'test-only-access', phone: '99112233' };
afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetAllMocks(); });

describe('phone verification control', () => {
  it('does not create a provider session when the service is unconfigured', async () => {
    calls.availability.mockResolvedValue({ available: false });
    render(<QuickPhoneVerification {...props} onVerified={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Утас баталгаажуулах' })).toBeDisabled());
    expect(calls.begin).not.toHaveBeenCalled();
  });
  it('polls after three seconds and accepts only a provider-confirmed result', async () => {
    calls.availability.mockResolvedValue({ available: true });
    const session = { sessionId: 'test-session', phone: props.phone, shortcode: '144773', text: 'A7K2',
      smsUri: 'sms:144773?body=A7K2', displayInstruction: 'test instruction', ticket: 'test-ticket',
      expiresAt: new Date(Date.now() + 300_000).toISOString() };
    calls.begin.mockResolvedValue(session);
    calls.check.mockResolvedValue({ sessionId: session.sessionId, sessionStatus: 'VERIFIED',
      verifiedAt: new Date(Date.now() - 1000).toISOString(), expiresAt: session.expiresAt });
    const onVerified = vi.fn();
    render(<QuickPhoneVerification {...props} onVerified={onVerified} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Утас баталгаажуулах' })).toBeEnabled());
    vi.useFakeTimers();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Утас баталгаажуулах' })); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2999); });
    expect(calls.check).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(calls.check).toHaveBeenCalledTimes(1);
    expect(onVerified).toHaveBeenLastCalledWith({ phone: props.phone, ticket: session.ticket });
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(calls.check).toHaveBeenCalledTimes(1);
  });
  it('invalidates previous verification when the phone changes', async () => {
    calls.availability.mockResolvedValue({ available: true });
    const onVerified = vi.fn();
    const view = render(<QuickPhoneVerification {...props} onVerified={onVerified} />);
    await act(async () => {});
    onVerified.mockClear();
    view.rerender(<QuickPhoneVerification {...props} phone="99887766" onVerified={onVerified} />);
    expect(onVerified).toHaveBeenCalledWith(null);
  });
});