import { z } from 'zod';

export const VERIFY_POLL_INTERVAL_MS = 3000;
export const VERIFY_SESSION_LIFETIME_MS = 300_000;
export const verifyPhoneSchema = z.string().trim().regex(/^[0-9]{8}$/, 'Утасны дугаараа 8 оронтой оруулна уу.');
export const verifySessionSchema = z.object({
  sessionId: z.string().min(1).max(200),
  phone: verifyPhoneSchema,
  shortcode: z.literal('144773'),
  text: z.string().min(2).max(120),
  smsUri: z.string().startsWith('sms:'),
  displayInstruction: z.string().min(1).max(1000),
  expiresAt: z.string().datetime(),
});
export const verifyStatusSchema = z.object({
  sessionId: z.string().min(1).max(200),
  sessionStatus: z.enum(['PENDING', 'VERIFIED', 'EXPIRED']),
  callbackStatus: z.enum(['PENDING', 'SENT', 'FAILED']).nullable().optional(),
  verifiedAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime(),
});
export type VerifySession = z.infer<typeof verifySessionSchema>;
export type VerifyStatus = z.infer<typeof verifyStatusSchema>;
export type VerifyPhoneProof = { ticket: string; phone: string };

export function phoneNeedsVerification(phone: string) {
  return phone.trim().length > 0;
}

export function verificationIsCurrent(status: VerifyStatus, now = Date.now()) {
  return status.sessionStatus === 'VERIFIED' && status.verifiedAt !== null &&
    Date.parse(status.verifiedAt) <= now && Date.parse(status.expiresAt) > now;
}