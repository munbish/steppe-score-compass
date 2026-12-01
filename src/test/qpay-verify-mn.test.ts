import { describe, expect, it } from 'vitest';
import { checkQPayPayment, createQPayInvoice } from '@/lib/qpay.server';

const cfg = { apiKey: 'test-key' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('Verify.MN QPay adapter', () => {
  it('sends the order id as idempotency key and keeps QR data', async () => {
    let headers: Headers | undefined;
    const invoice = await createQPayInvoice(cfg, { orderId: 'order-1', amount: 8000, description: 'x' }, (async (_u: RequestInfo | URL, init?: RequestInit) => {
      headers = new Headers(init?.headers);
      return json({ invoiceId: 'inv1', status: 'OPEN', amount: 8000, qrText: 'q', qrImage: 'abc', urls: [], expiresAt: '2099-01-01T00:00:00Z' }, 201);
    }) as typeof fetch);
    expect(headers?.get('Idempotency-Key')).toBe('order-1');
    expect(invoice.reference).toBe('inv1');
    expect(invoice.payload.qr_image).toBe('abc');
  });
  it('confirms only a PAID invoice with the exact amount', async () => {
    const paid = (amount: number, status = 'PAID') => (async () => json({ invoiceId: 'inv1', status, amount })) as unknown as typeof fetch;
    expect((await checkQPayPayment(cfg, 'inv1', 8000, paid(8000))).verified).toBe(true);
    expect((await checkQPayPayment(cfg, 'inv1', 8000, paid(7999))).verified).toBe(false);
    expect((await checkQPayPayment(cfg, 'inv1', 8000, paid(8000, 'OPEN'))).verified).toBe(false);
  });
});
