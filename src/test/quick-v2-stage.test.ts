import { describe, expect, it } from 'vitest';
import { QUICK_V2_QUESTION_COUNT, quickV2StageFor, type QuickV2PublicDetail } from '@/lib/quick-v2';

type Detail = Pick<QuickV2PublicDetail, 'status' | 'payment_status' | 'answers' | 'verified_phone' | 'report'>;

function detail(over: Partial<Detail> = {}): Detail {
  const answered = over.answers ?? Array.from({ length: QUICK_V2_QUESTION_COUNT }, (_, index) => ({
    question_code: `Q${String(index + 1).padStart(2, '0')}`,
    answer_score: 1,
    answer_option: null,
  }));
  return {
    status: 'in_progress',
    payment_status: 'PENDING',
    answers: answered,
    verified_phone: null,
    report: null,
    ...over,
  };
}

describe('Quick Score stage order', () => {
  it('shows the phone confirmation as soon as all fifteen answers are in', () => {
    expect(quickV2StageFor(detail())).toBe('phone');
  });
  it('keeps the quiz open while answers are missing', () => {
    expect(quickV2StageFor(detail({ answers: detail().answers.slice(0, 14) }))).toBe('quiz');
    expect(quickV2StageFor(detail({ answers: [] }))).toBe('quiz');
  });
  it('lets a verified customer through to the contact step', () => {
    expect(quickV2StageFor(detail({ verified_phone: '99112233' }))).toBe('contact');
  });
  it('sends a completed assessment to payment and a paid one with a report to the result', () => {
    expect(quickV2StageFor(detail({ status: 'completed', verified_phone: '99112233' }))).toBe('payment');
    expect(quickV2StageFor(detail({ status: 'completed', verified_phone: '99112233' }))).toBe('payment');
    expect(quickV2StageFor(detail({ status: 'completed', payment_status: 'PAID', verified_phone: '99112233', report: { status: 'generated', generated_at: null, attempts: 1 } }))).toBe('result');
  });
  it('opens the report page for a resume link that only carries the report', () => {
    expect(quickV2StageFor(detail({ status: 'completed', verified_phone: '99112233' }), true)).toBe('payment');
    expect(quickV2StageFor(detail({ status: 'completed', payment_status: 'PAID', verified_phone: '99112233', report: { status: 'generated', generated_at: null, attempts: 1 } }), true)).toBe('result');
  });
  it('shows paid results immediately while the PDF is pending, generating or failed', () => {
    for (const status of ['pending', 'generating', 'failed']) {
      expect(quickV2StageFor(detail({ status: 'completed', payment_status: 'PAID', report: { status, generated_at: null, attempts: 1 } }))).toBe('result');
    }
    expect(quickV2StageFor(detail({ status: 'completed', payment_status: 'PAID', report: null }), true)).toBe('result');
  });
  it('does not unlock unpaid results even if a PDF status says generated', () => {
    expect(quickV2StageFor(detail({ status: 'completed', payment_status: 'PENDING', report: { status: 'generated', generated_at: null, attempts: 1 } }))).toBe('payment');
  });
});
