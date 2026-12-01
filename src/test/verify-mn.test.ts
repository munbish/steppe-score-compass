// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createVerifySession, getVerifySessionStatus, readVerifyTicket, requireVerifiedPhone, VerifyMnError } from '@/lib/verify-mn.server';
import { VERIFY_POLL_INTERVAL_MS, VERIFY_SESSION_LIFETIME_MS, verificationIsCurrent, verifyPhoneSchema } from '@/lib/verify-mn';

const assessmentId = 'f404cd41-e41c-4a69-a71b-57f7734d9463';
const config = { apiKey: 'test-only-provider-credential', signingKey: 'test-only-signing-material-not-a-runtime-secret' };
const phone = '99112233';
function provider() {
  return vi.fn<typeof fetch>(async (url, init) => {
    if (init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as { phone: string; text: string };
      return Response.json({ sessionId: 'test-session-1', phone: body.phone, text: body.text, shortcode: '144773',
        smsUri: `sms:144773?body=${body.text}`, displayInstruction: 'Test instruction',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      }, { status: 201 });
    }
    return Response.json({ sessionId: 'test-session-1', sessionStatus: 'VERIFIED', callbackStatus: 'PENDING',
      verifiedAt: new Date(Date.now() - 1000).toISOString(), expiresAt: new Date(Date.now() + 299_000).toISOString(),
    });
  });
}

describe('Verify.MN contract and verification boundary', () => {
  it('polls at the requested three-second interval', () => expect(VERIFY_POLL_INTERVAL_MS).toBe(3000));
  it('limits sessions to the requested 300 seconds', () => expect(VERIFY_SESSION_LIFETIME_MS).toBe(300_000));
  it('accepts eight-digit phone numbers and rejects other lengths', () => {
    expect(verifyPhoneSchema.safeParse('99112233').success).toBe(true);
    expect(verifyPhoneSchema.safeParse('9911223').success).toBe(false);
    expect(verifyPhoneSchema.safeParse('991122334').success).toBe(false);
  });
  it('posts the phone and generated text, omitting callback and shortcode', async () => {
    const transport = provider();
    const session = await createVerifySession(config, assessmentId, phone, transport);
    const call = transport.mock.calls[0];
    expect(call?.[0]).toBe('https://api.verify.mn/sessions');
    expect(call?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ phone, text: session.text });
    expect(session.shortcode).toBe('144773');
    expect(call?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });
  it('uses GET on the provider session, never a client-supplied status', async () => {
    const transport = provider();
    await getVerifySessionStatus('test-session-1', transport);
    expect(transport.mock.calls[0]?.[0]).toBe('https://api.verify.mn/sessions/test-session-1');
    expect(transport.mock.calls[0]?.[1]?.method).toBe('GET');
  });
  it('rejects the documented duplicate-session 409 response', async () => {
    const transport = vi.fn<typeof fetch>(async () => Response.json({ statusCode: 409, message: 'Conflict', code: 'Conflict' }, { status: 409 }));
    await expect(createVerifySession(config, assessmentId, phone, transport)).rejects.toMatchObject({ statusCode: 409 });
  });
  it('does not follow redirects containing a bearer credential', async () => {
    const transport = provider();
    await createVerifySession(config, assessmentId, phone, transport);
    expect(transport.mock.calls[0]?.[1]?.redirect).toBe('manual');
  });
  it('rejects tampered tickets', async () => {
    const session = await createVerifySession(config, assessmentId, phone, provider());
    await expect(readVerifyTicket(config.signingKey, `${session.ticket}x`, assessmentId, phone)).rejects.toThrow();
  });
  it('rejects verification reuse for a different phone', async () => {
    const session = await createVerifySession(config, assessmentId, phone, provider());
    await expect(readVerifyTicket(config.signingKey, session.ticket, assessmentId, '99887766')).rejects.toThrow();
  });
  it('rejects verification reuse for another assessment', async () => {
    const session = await createVerifySession(config, assessmentId, phone, provider());
    await expect(readVerifyTicket(config.signingKey, session.ticket, 'aa04cd41-e41c-4a69-a71b-57f7734d9463', phone)).rejects.toThrow();
  });
  it('rechecks the provider before accepting a verified phone', async () => {
    const transport = provider();
    const session = await createVerifySession(config, assessmentId, phone, transport);
    const status = await requireVerifiedPhone(config.signingKey, session.ticket, assessmentId, phone, transport);
    expect(status.sessionStatus).toBe('VERIFIED');
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it.each(['PENDING', 'EXPIRED'] as const)('rejects provider status %s', async (sessionStatus) => {
    const session = await createVerifySession(config, assessmentId, phone, provider());
    const transport = vi.fn<typeof fetch>(async () => Response.json({ sessionId: session.sessionId, sessionStatus,
      verifiedAt: null, expiresAt: session.expiresAt }));
    await expect(requireVerifiedPhone(config.signingKey, session.ticket, assessmentId, phone, transport)).rejects.toThrow();
  });
  it('rejects a VERIFIED status past its expiry', () => {
    expect(verificationIsCurrent({ sessionId: 'test', sessionStatus: 'VERIFIED', verifiedAt: new Date(0).toISOString(), expiresAt: new Date(300_000).toISOString() }, 300_001)).toBe(false);
  });
  it('fails safely on network errors', async () => {
    const transport = vi.fn<typeof fetch>(async () => { throw new Error('network'); });
    await expect(getVerifySessionStatus('test', transport)).rejects.toBeInstanceOf(VerifyMnError);
  });
});