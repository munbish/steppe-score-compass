import { createServerFn } from '@tanstack/react-start';
import { quickV2AccessSchema } from './quick-v2';
import { verificationIsCurrent, verifyPhoneSchema } from './verify-mn';
import { z } from 'zod';
import { readQuickPublic } from './quick-v2.server';
import { createVerifySession, getVerifySessionStatus, readVerifyTicket } from './verify-mn.server';

const inputSchema = quickV2AccessSchema.extend({ phone: verifyPhoneSchema });
export const getVerifyAvailability = createServerFn({ method: 'GET' }).handler(() => ({
  available: Boolean(process.env['VERIFY_API_KEY'] && process.env['VERIFY_SESSION_SECRET']),
}));

export const beginQuickPhoneVerification = createServerFn({ method: 'POST' }).inputValidator(inputSchema).handler(async ({ data }) => {
  const assessment = await readQuickPublic(data.id, data.token);
  if (assessment.status !== 'in_progress') throw new Error('Энэ үнэлгээ аль хэдийн дууссан байна.');
  const apiKey = process.env['VERIFY_API_KEY']; const signingKey = process.env['VERIFY_SESSION_SECRET'];
  if (!apiKey || !signingKey) throw new Error('Утас баталгаажуулах үйлчилгээ түр боломжгүй байна.');
  return createVerifySession({ apiKey, signingKey }, data.id, data.phone);
});

export const checkQuickPhoneVerification = createServerFn({ method: 'POST' }).inputValidator(inputSchema.extend({ ticket: z.string().max(2000) })).handler(async ({ data }) => {
  await readQuickPublic(data.id, data.token);
  const secret = process.env['VERIFY_SESSION_SECRET'];
  if (!secret) throw new Error('Утас баталгаажуулах үйлчилгээ түр боломжгүй байна.');
  const ticket = await readVerifyTicket(secret, data.ticket, data.id, data.phone);
  const status = await getVerifySessionStatus(ticket.sessionId);
  // The server decides: only a provider-confirmed session marks the phone as verified.
  if (verificationIsCurrent(status)) {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('quick_assessments').update({ verified_phone: ticket.phone, phone_verified_at: new Date().toISOString() }).eq('id', data.id).eq('status', 'in_progress');
    if (error) throw new Error('Баталгаажсан дугаар хадгалагдсангүй. Дахин шалгана уу.');
  }
  return status;
});