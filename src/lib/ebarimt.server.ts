import { z } from 'zod';

// eBarimt receipts via Verify.MN. Only the ДДТД is ever stored; lottery and
// qrData are returned to the customer once and never persisted or logged.
const BASE_URL = 'https://api.verify.mn';
const PRODUCT_NAME = 'FoodBizScore Quick Score үнэлгээ';
type Transport = typeof fetch;

const receiptSchema = z.object({
  ddtd: z.string().min(1).max(200),
  status: z.string(),
  amount: z.coerce.number(),
  vat: z.coerce.number().nullable().optional(),
  lottery: z.string().nullable().optional(),
  qrData: z.string().nullable().optional(),
  date: z.string().nullable().optional(),
}).passthrough();

export type EbarimtReceipt = { ddtd: string; amount: number; vat: number | null; lottery: string | null; qrData: string | null; date: string | null };
export type EbarimtOutcome =
  | { kind: 'issued'; receipt: z.infer<typeof receiptSchema> }
  | { kind: 'retry'; status: 'RESULT_UNKNOWN' | 'RETRY' | 'IN_PROGRESS'; delayMs: number }
  | { kind: 'insufficient_balance' }
  | { kind: 'failed'; httpStatus: number };

export function ebarimtIdempotencyKey(orderId: string) {
  // Fixed per order forever: a new key could create a duplicate receipt.
  return `ebarimt-${orderId}`;
}

export function ebarimtBody(amount: number, buyer: { customerRegNo?: string | null; consumerNo?: string | null }) {
  const body: Record<string, unknown> = { amount, name: PRODUCT_NAME, paymentCode: 'BANK_TRANSFER_QPAY' };
  if (buyer.customerRegNo && /^[0-9]{7}$/.test(buyer.customerRegNo)) body['customerRegNo'] = buyer.customerRegNo;
  else if (buyer.consumerNo && /^[0-9]{8}$/.test(buyer.consumerNo)) body['consumerNo'] = buyer.consumerNo;
  return body;
}

export async function requestEbarimt(apiKey: string, orderId: string, body: Record<string, unknown>, transport: Transport = fetch, timeoutMs = 15_000): Promise<EbarimtOutcome> {
  let response: Response;
  try {
    response = await transport(`${BASE_URL}/ebarimt/receipts`, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': ebarimtIdempotencyKey(orderId) },
      body: JSON.stringify(body),
    });
  } catch {
    // No answer: the receipt may or may not exist. Retry later with the SAME key.
    return { kind: 'retry', status: 'RESULT_UNKNOWN', delayMs: 3 * 60_000 };
  }
  if (response.ok) {
    try { return { kind: 'issued', receipt: receiptSchema.parse(await response.json()) }; }
    catch { return { kind: 'retry', status: 'RESULT_UNKNOWN', delayMs: 3 * 60_000 }; }
  }
  let code = '';
  try { code = String(((await response.json()) as { code?: unknown }).code ?? ''); } catch { /* body not needed */ }
  if (response.status === 402) return { kind: 'insufficient_balance' };
  if (response.status === 409) return { kind: 'retry', status: 'IN_PROGRESS', delayMs: 60_000 };
  if (response.status === 424 && code === 'THIRD_PARTY') return { kind: 'retry', status: 'RETRY', delayMs: 2 * 60_000 };
  if (response.status === 424 || response.status >= 500) return { kind: 'retry', status: 'RESULT_UNKNOWN', delayMs: 3 * 60_000 };
  return { kind: 'failed', httpStatus: response.status };
}

/**
 * Issue (or, for the customer's first view, replay with the same key) the receipt for a PAID order.
 * deliver=true returns lottery/qrData to the caller exactly once.
 */
export async function issueEbarimtForOrder(orderId: string, options: { deliver: boolean; timeoutMs?: number }, transport: Transport = fetch): Promise<EbarimtReceipt | null> {
  const apiKey = process.env['VERIFY_API_KEY'];
  if (!apiKey) return null;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: order, error } = await supabaseAdmin.from('orders')
    .select('id,status,amount,ebarimt_ddtd,ebarimt_receipt_delivered,ebarimt_attempts,ebarimt_next_attempt_at,ebarimt_customer_reg_no,ebarimt_consumer_no,quick_assessment_id')
    .eq('id', orderId).maybeSingle();
  if (error || !order || order.status !== 'PAID' || !order.quick_assessment_id) return null;
  if (order.ebarimt_ddtd && (order.ebarimt_receipt_delivered || !options.deliver)) return null;
  if (!order.ebarimt_ddtd && order.ebarimt_next_attempt_at && Date.parse(order.ebarimt_next_attempt_at) > Date.now()) return null;

  const outcome = await requestEbarimt(apiKey, order.id, ebarimtBody(Number(order.amount), { customerRegNo: order.ebarimt_customer_reg_no, consumerNo: order.ebarimt_consumer_no }), transport, options.timeoutMs);
  const now = Date.now();
  if (outcome.kind === 'issued') {
    if (order.ebarimt_ddtd && order.ebarimt_ddtd !== outcome.receipt.ddtd) return null;
    await supabaseAdmin.from('orders').update({
      ebarimt_ddtd: outcome.receipt.ddtd, ebarimt_status: 'ISSUED', ebarimt_next_attempt_at: null,
      ebarimt_receipt_delivered: order.ebarimt_receipt_delivered || options.deliver,
    }).eq('id', order.id);
    if (!options.deliver) return null;
    const r = outcome.receipt;
    return { ddtd: r.ddtd, amount: r.amount, vat: r.vat ?? null, lottery: r.lottery ?? null, qrData: r.qrData ?? null, date: r.date ?? null };
  }
  if (order.ebarimt_ddtd) return null; // replay failed; keep the stored ДДТД untouched
  const attempts = order.ebarimt_attempts + 1;
  if (outcome.kind === 'retry') {
    await supabaseAdmin.from('orders').update({ ebarimt_status: outcome.status, ebarimt_attempts: attempts, ebarimt_next_attempt_at: new Date(now + outcome.delayMs).toISOString() }).eq('id', order.id);
    return null;
  }
  const status = outcome.kind === 'insufficient_balance' ? 'INSUFFICIENT_BALANCE' : 'FAILED';
  await supabaseAdmin.from('orders').update({ ebarimt_status: status, ebarimt_attempts: attempts, ebarimt_next_attempt_at: new Date(now + (status === 'FAILED' ? 60 : 15) * 60_000).toISOString() }).eq('id', order.id);
  await supabaseAdmin.from('audit_logs').insert({
    actor_id: null, action: status === 'FAILED' ? 'ebarimt_failed' : 'ebarimt_insufficient_balance', entity: 'orders', entity_id: order.id,
    details: outcome.kind === 'failed' ? { http_status: outcome.httpStatus, attempts } : { attempts },
  });
  return null;
}
