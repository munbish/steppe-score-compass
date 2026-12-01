import { z } from 'zod';

export interface QPayConfig {
  username?: string | undefined;
  password?: string | undefined;
  invoiceCode?: string | undefined;
  baseUrl: string;
}
interface QPayInvoiceInput {
  orderId: string;
  amount: number;
  callbackUrl: string;
}

const tokenSchema = z.object({ access_token: z.string().min(20) });
const invoiceSchema = z.object({
  invoice_id: z.string().min(1),
  qr_text: z.string().optional(),
  qPay_shortUrl: z.string().optional(),
  urls: z.array(z.object({ name: z.string(), link: z.string() })).optional(),
});

async function qpayToken(config: Required<Pick<QPayConfig, 'username' | 'password' | 'invoiceCode' | 'baseUrl'>>) {
  const response = await fetch(`${config.baseUrl}/auth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${config.username}:${config.password}`).toString('base64')}` },
  });
  if (!response.ok) throw new Error('QPay authentication failed');
  return tokenSchema.parse(await response.json()).access_token;
}
export function hasQPayCredentials(config: QPayConfig): config is Required<Pick<QPayConfig, 'username' | 'password' | 'invoiceCode' | 'baseUrl'>> {
  return Boolean(config.username && config.password && config.invoiceCode);
}
export async function createQPayInvoice(config: QPayConfig, input: QPayInvoiceInput) {
  if (!hasQPayCredentials(config)) {
    return { provider: 'mock', reference: `mock-${input.orderId}`, payload: { sandbox: true, amount: input.amount, currency: 'MNT' } };
  }
  const token = await qpayToken(config);
  const response = await fetch(`${config.baseUrl}/invoice`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      invoice_code: config.invoiceCode,
      sender_invoice_no: input.orderId,
      invoice_receiver_code: config.invoiceCode,
      invoice_description: 'FOOD BIZ SCORE Quick Assessment Report',
      amount: input.amount,
      callback_url: input.callbackUrl,
    }),
  });
  if (!response.ok) throw new Error('QPay invoice creation failed');
  const invoice = invoiceSchema.parse(await response.json());
  return { provider: 'qpay', reference: invoice.invoice_id, payload: invoice };
}
export async function checkQPayPayment(config: QPayConfig, invoiceId: string, expectedAmount: number) {
  if (!hasQPayCredentials(config)) throw new Error('QPay is not configured');
  const token = await qpayToken(config);
  const response = await fetch(`${config.baseUrl}/payment/check`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ invoice_id: invoiceId }),
  });
  if (!response.ok) return { status: 'PENDING', verified: false };
  const body = z.object({ rows: z.array(z.object({ payment_status: z.string(), payment_amount: z.number() }).passthrough()).optional() }).passthrough().parse(await response.json());
  const paid = (body.rows ?? []).some((row) => row.payment_status === 'PAID' && Number(row.payment_amount) === expectedAmount);
  return { status: paid ? 'PAID' : 'PENDING', verified: paid };
}
