import { z } from 'zod';

// QPay payments go through Verify.MN's QPay service (https://api.verify.mn).
const BASE_URL = 'https://api.verify.mn';

export interface QPayConfig {
  apiKey?: string | undefined;
}
interface QPayInvoiceInput {
  orderId: string;
  amount: number;
  description: string;
  callbackUrl?: string;
}
type Transport = typeof fetch;

const invoiceSchema = z.object({
  invoiceId: z.string().min(1).max(200),
  status: z.string(),
  amount: z.coerce.number(),
  description: z.string().optional(),
  qrText: z.string().optional(),
  qrImage: z.string().optional(),
  urls: z.array(z.object({ name: z.string(), logo: z.string().optional(), link: z.string() }).passthrough()).optional(),
  expiresAt: z.string().optional(),
}).passthrough();
const statusSchema = z.object({
  invoiceId: z.string().min(1),
  status: z.enum(['OPEN', 'PAID', 'EXPIRED']),
  amount: z.coerce.number(),
  paidAt: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
}).passthrough();

export class QPayError extends Error {
  constructor(public statusCode: number, message: string) { super(message); }
}

export function hasQPayCredentials(config: QPayConfig): config is { apiKey: string } {
  return Boolean(config.apiKey);
}

async function request(config: { apiKey: string }, path: string, init: RequestInit, transport: Transport) {
  let response: Response;
  try {
    response = await transport(`${BASE_URL}${path}`, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${config.apiKey}` },
      signal: AbortSignal.timeout(15_000), redirect: 'manual',
    });
  } catch {
    throw new QPayError(503, 'Төлбөрийн үйлчилгээтэй холбогдсонгүй. Дахин оролдоно уу.');
  }
  if (!response.ok) {
    // Never forward raw provider bodies to the customer.
    const messages: Record<number, string> = {
      401: 'Төлбөрийн үйлчилгээний холболт тохируулагдаагүй байна.',
      402: 'Төлбөрийн үйлчилгээ түр боломжгүй байна. Бид удахгүй засна.',
      403: 'Төлбөрийн үйлчилгээ идэвхжээгүй байна.',
      404: 'Нэхэмжлэл олдсонгүй.',
      409: 'Нэхэмжлэл үүсч байна. Хэдэн секундын дараа дахин оролдоно уу.',
      422: 'Нэхэмжлэлийн мэдээлэл зөрчилтэй байна.',
      424: 'Банкны систем түр хариу өгсөнгүй. Дахин оролдоно уу.',
      429: 'Хүсэлт хэтэрсэн. Түр хүлээгээд дахин оролдоно уу.',
    };
    throw new QPayError(response.status, messages[response.status] ?? 'Төлбөрийн үйлчилгээ түр боломжгүй байна.');
  }
  try { return await response.json() as unknown; }
  catch { throw new QPayError(502, 'Төлбөрийн үйлчилгээний хариу уншигдсангүй.'); }
}

export async function createQPayInvoice(config: QPayConfig, input: QPayInvoiceInput, transport: Transport = fetch) {
  if (!hasQPayCredentials(config)) {
    return { provider: 'mock', reference: `mock-${input.orderId}`, payload: { sandbox: true, amount: input.amount, currency: 'MNT' }, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() };
  }
  const body: Record<string, unknown> = { amount: input.amount, description: input.description.slice(0, 100) };
  if (input.callbackUrl) body['callbackUrl'] = input.callbackUrl;
  let raw: unknown; let attempt = 0;
  for (;;) {
    try {
      // The order id is the idempotency key, so retries never create a second invoice.
      raw = await request(config, '/qpay/invoices', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `${input.orderId}` }, body: JSON.stringify(body) }, transport);
      break;
    } catch (error) {
      if (error instanceof QPayError && (error.statusCode === 424 || error.statusCode === 409) && attempt < 2) { attempt++; await new Promise((r) => setTimeout(r, 1000 * attempt)); continue; }
      throw error;
    }
  }
  const invoice = invoiceSchema.parse(raw);
  if (invoice.amount !== input.amount) throw new QPayError(502, 'Нэхэмжлэлийн дүн зөрүүтэй байна.');
  const expiresAt = invoice.expiresAt && !Number.isNaN(Date.parse(invoice.expiresAt)) ? invoice.expiresAt : new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  return {
    provider: 'qpay',
    reference: invoice.invoiceId,
    payload: { invoice_id: invoice.invoiceId, qr_text: invoice.qrText ?? null, qr_image: invoice.qrImage ?? null, urls: (invoice.urls ?? []).map((u) => ({ name: u.name, link: u.link, logo: u.logo ?? null })), expires_at: expiresAt },
    expiresAt,
  };
}

export async function checkQPayPayment(config: QPayConfig, invoiceId: string, expectedAmount: number, transport: Transport = fetch) {
  if (!hasQPayCredentials(config)) throw new QPayError(401, 'Төлбөрийн үйлчилгээний холболт тохируулагдаагүй байна.');
  const invoice = statusSchema.parse(await request(config, `/qpay/invoices/${encodeURIComponent(invoiceId)}`, { method: 'GET' }, transport));
  const paid = invoice.invoiceId === invoiceId && invoice.status === 'PAID' && invoice.amount === expectedAmount;
  return { status: paid ? 'PAID' : invoice.status === 'PAID' ? 'AMOUNT_MISMATCH' : invoice.status, verified: paid };
}
