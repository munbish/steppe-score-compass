import { z } from 'zod';
import { VERIFY_SESSION_LIFETIME_MS, verificationIsCurrent, verifyPhoneSchema, verifySessionSchema, verifyStatusSchema } from './verify-mn';

const BASE_URL = 'https://api.verify.mn';
type Config = { apiKey: string; signingKey: string };
type Transport = typeof fetch;
const ticketSchema = z.object({
  assessmentId: z.string().uuid(), phone: verifyPhoneSchema,
  sessionId: z.string().min(1).max(200), expiresAt: z.number(),
});

export class VerifyMnError extends Error {
  constructor(public statusCode: number, public code: string, message: string) { super(message); }
}

async function request(path: string, init: RequestInit, transport: Transport) {
  let response: Response;
  try {
    response = await transport(`${BASE_URL}${path}`, { ...init, signal: AbortSignal.timeout(15_000), redirect: 'manual' });
  } catch {
    throw new VerifyMnError(503, 'UNAVAILABLE', 'Утас баталгаажуулах үйлчилгээтэй холбогдсонгүй. Дахин оролдоно уу.');
  }
  if (!response.ok) {
    // Provider messages may contain customer information; never log or forward raw bodies.
    const messages: Record<number, string> = {
      400: 'Утасны дугаар эсвэл баталгаажуулах хүсэлт буруу байна.',
      401: 'Утас баталгаажуулах үйлчилгээний холболт тохируулагдаагүй байна.',
      403: 'Verify.MN төсөлд Verify үйлчилгээ асаалттай эсэхийг шалгана уу.',
      404: 'Баталгаажуулах хүсэлт олдсонгүй. Шинэ хүсэлт үүсгэнэ үү.',
      409: 'Идэвхтэй баталгаажуулах хүсэлт байна. Түр хүлээгээд дахин оролдоно уу.',
      429: 'Хүсэлт хэтэрсэн. Түр хүлээгээд дахин оролдоно уу.',
    };
    throw new VerifyMnError(response.status, 'PROVIDER_ERROR', messages[response.status] ?? 'Утас баталгаажуулах үйлчилгээ түр боломжгүй байна.');
  }
  try { return await response.json() as unknown; }
  catch { throw new VerifyMnError(502, 'INVALID_RESPONSE', 'Баталгаажуулах үйлчилгээний хариу уншигдсангүй.'); }
}

async function signingKey(secret: string) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function createVerifySession(config: Config, assessmentId: string, phone: string, transport: Transport = fetch) {
  verifyPhoneSchema.parse(phone);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let text = ''; let session: z.infer<typeof verifySessionSchema> | undefined;
  for (let attempt = 0; attempt < 3 && !session; attempt++) {
    text = Array.from(crypto.getRandomValues(new Uint8Array(4)), (value) => alphabet[value % alphabet.length]).join('');
    try {
      session = verifySessionSchema.parse(await request('/sessions', {
        method: 'POST', headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, text }), // Default shortcode; deliberately no callback URL.
      }, transport));
    } catch (error) {
      // 409: same phone + text already active; retry with a fresh text.
      if (error instanceof VerifyMnError && error.statusCode === 409 && attempt < 2) continue;
      throw error;
    }
  }
  if (!session) throw new VerifyMnError(409, 'CONFLICT', 'Идэвхтэй баталгаажуулах хүсэлт байна. Түр хүлээгээд дахин оролдоно уу.');
  if (session.phone !== phone || session.text !== text || Date.parse(session.expiresAt) <= Date.now()) {
    throw new Error('Баталгаажуулах хүсэлтийн мэдээлэл тохирохгүй байна.');
  }
  const payload = Buffer.from(JSON.stringify({ assessmentId, phone, sessionId: session.sessionId,
    expiresAt: Math.min(Date.parse(session.expiresAt), Date.now() + VERIFY_SESSION_LIFETIME_MS),
  })).toString('base64url');
  const signature = await crypto.subtle.sign('HMAC', await signingKey(config.signingKey), new TextEncoder().encode(payload));
  return { ...session, ticket: `${payload}.${Buffer.from(signature).toString('base64url')}` };
}

export async function readVerifyTicket(secret: string, ticket: string, assessmentId: string, phone: string) {
  const parts = ticket.split('.');
  const payload = parts[0]; const signature = parts[1];
  if (parts.length !== 2 || !payload || !signature || ticket.length > 2000) throw new Error('Баталгаажуулах хүсэлт хүчингүй байна.');
  const valid = await crypto.subtle.verify('HMAC', await signingKey(secret), Buffer.from(signature, 'base64url'), new TextEncoder().encode(payload));
  if (!valid) throw new Error('Баталгаажуулах хүсэлт хүчингүй байна.');
  const data = ticketSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')));
  if (data.assessmentId !== assessmentId || data.phone !== phone || data.expiresAt <= Date.now()) {
    throw new Error('Утасны дугаараа дахин баталгаажуулна уу.');
  }
  return data;
}

export async function getVerifySessionStatus(sessionId: string, transport: Transport = fetch) {
  const status = verifyStatusSchema.parse(await request(`/sessions/${encodeURIComponent(sessionId)}`, { method: 'GET' }, transport));
  if (status.sessionId !== sessionId) throw new Error('Баталгаажуулах хүсэлтийн мэдээлэл тохирохгүй байна.');
  return status;
}

export async function requireVerifiedPhone(secret: string, ticket: string, assessmentId: string, phone: string, transport: Transport = fetch) {
  const data = await readVerifyTicket(secret, ticket, assessmentId, phone);
  const status = await getVerifySessionStatus(data.sessionId, transport);
  if (!verificationIsCurrent(status)) throw new Error('Төлбөр рүү үргэлжлэхийн өмнө утасны дугаараа баталгаажуулна уу.');
  return status;
}