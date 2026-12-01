import { describe, expect, it } from 'vitest';
import { ebarimtBody, ebarimtIdempotencyKey, requestEbarimt } from '@/lib/ebarimt.server';

const res = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('eBarimt rules', () => {
  it('uses a fixed per-order idempotency key', () => {
    expect(ebarimtIdempotencyKey('abc')).toBe('ebarimt-abc');
  });
  it('builds the agreed body with optional buyer codes', () => {
    expect(ebarimtBody(8000, {})).toEqual({ amount: 8000, name: 'FoodBizScore Quick Score үнэлгээ', paymentCode: 'BANK_TRANSFER_QPAY' });
    expect(ebarimtBody(8000, { customerRegNo: '1234567' })).toMatchObject({ customerRegNo: '1234567' });
    expect(ebarimtBody(8000, { consumerNo: '12345678' })).toMatchObject({ consumerNo: '12345678' });
    expect(ebarimtBody(8000, { consumerNo: '123' })).not.toHaveProperty('consumerNo');
  });
  it('classifies provider answers', async () => {
    expect((await requestEbarimt('k', 'o', {}, res(201, { ddtd: 'D1', status: 'ISSUED', amount: 8000 }))).kind).toBe('issued');
    expect(await requestEbarimt('k', 'o', {}, res(424, { code: 'RESULT_UNKNOWN' }))).toMatchObject({ kind: 'retry', status: 'RESULT_UNKNOWN' });
    expect(await requestEbarimt('k', 'o', {}, res(424, { code: 'THIRD_PARTY' }))).toMatchObject({ kind: 'retry', status: 'RETRY' });
    expect((await requestEbarimt('k', 'o', {}, res(402, { code: 'INSUFFICIENT_BALANCE' }))).kind).toBe('insufficient_balance');
    const offline = (async () => { throw new Error('net'); }) as unknown as typeof fetch;
    expect(await requestEbarimt('k', 'o', {}, offline)).toMatchObject({ kind: 'retry', status: 'RESULT_UNKNOWN' });
  });
});
