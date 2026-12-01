import { z } from 'zod';
import { verifyPhoneSchema } from './verify-mn';

export const QUICK_V2_VERSION = 'quick-2.1';
export const QUICK_V2_QUESTION_COUNT = 15;
export const QUICK_V2_MAX_RAW_SCORE = 42;

export const quickV2BusinessTypes = [
  ['restaurant_cafe', 'Ресторан / кафе'],
  ['catering_canteen', 'Катеринг / нийтийн хоол'],
  ['food_production', 'Хүнсний үйлдвэрлэл'],
  ['fast_food_delivery', 'Түргэн хоол / хүргэлт'],
  ['hotel_resort', 'Зочид буудал / амралтын газар'],
  ['other', 'Бусад'],
] as const;
export const quickV2BusinessCodes = quickV2BusinessTypes.map(([code]) => code);
export const quickV2AnswerLabels = [
  'Огт хэрэгжүүлдэггүй.',
  'Заримдаа хэрэгжүүлдэг.',
  'Тогтмол хэрэгжүүлдэг.',
  'Системтэй, хэмжүүртэй хэрэгжүүлдэг.',
] as const;
export const quickV2MaturityLabels: Record<string, string> = {
  STARTER: 'Эхлэл шат',
  BASIC: 'Суурь шат',
  DEVELOPING: 'Хөгжиж байгаа',
  ESTABLISHED: 'Тогтсон системтэй',
  ADVANCED: 'Дэвшилтэт',
  QUICK_BASE: 'Суурь түвшин',
  QUICK_DEVELOPING: 'Хөгжүүлэх шаардлагатай',
  QUICK_STABLE: 'Харьцангуй тогтвортой',
  QUICK_SYSTEMATIC: 'Системтэй удирдлагын түвшин',
};

export function quickV2AnswerOptions(guidance: unknown): Array<{ score: number; label: string }> {
  const source = guidance && typeof guidance === 'object' && !Array.isArray(guidance) ? guidance as Record<string, unknown> : {};
  return [0, 1, 2, 3].map((score) => ({ score, label: typeof source[String(score)] === 'string' ? String(source[String(score)]) : quickV2AnswerLabels[score] ?? '' }));
}

const token = z.string().regex(/^[A-Za-z0-9_-]{40,128}$/);
export const quickV2AccessSchema = z.strictObject({ id: z.string().uuid(), token });
export const quickV2AnswerSchema = quickV2AccessSchema.extend({
  question_code: z.string().regex(/^Q(0[1-9]|1[0-5])$/),
  current_question: z.number().int().min(1).max(15),
  answer_score: z.number().int().min(0).max(3).optional(),
  answer_option: z.enum(quickV2BusinessCodes).optional(),
}).superRefine((value, context) => {
  if (value.question_code === 'Q01' && !value.answer_option) context.addIssue({ code: 'custom', message: 'Бизнесийн төрлөө сонгоно уу.' });
  if (value.question_code !== 'Q01' && value.answer_score === undefined) context.addIssue({ code: 'custom', message: 'Хариултаа сонгоно уу.' });
});
export const quickV2ContactSchema = quickV2AccessSchema.extend({
  customer_name: z.string().trim().min(2).max(120),
  business_name: z.string().trim().min(2).max(160),
  customer_email: z.string().trim().email().max(254),
  customer_phone: z.union([z.literal(''), verifyPhoneSchema]),
  phone_verification_ticket: z.string().min(1).max(2000).optional(),
  ebarimt_customer_reg_no: z.union([z.literal(''), z.string().trim().regex(/^[0-9]{7}$/, 'Байгууллагын регистр 7 оронтой байна.')]).optional(),
  ebarimt_consumer_no: z.union([z.literal(''), z.string().trim().regex(/^[0-9]{8}$/, 'Иргэний eBarimt код 8 оронтой байна.')]).optional(),
  privacy_accepted: z.literal(true),
  report_accepted: z.literal(true),
});

const categoryScoreSchema = z.object({
  percent: z.number().min(0).max(100),
  weight: z.number().min(0).max(100),
  weighted_score: z.number(),
  criteria_count: z.number().int().min(1).max(3),
  raw_score: z.number().int().min(0).max(9),
  max_score: z.number().int().min(3).max(9),
  question_codes: z.array(z.string()),
});
export const quickV2PublicDetailSchema = z.object({
  id: z.string().uuid(),
  scoring_version: z.string(),
  status: z.string(),
  current_question: z.number().int(),
  business_type: z.enum(quickV2BusinessCodes),
  business_name: z.string(),
  customer_name: z.string().nullable(),
  customer_email: z.string().nullable(),
  customer_phone: z.string().nullable(),
  verified_phone: z.string().nullable().optional(),
  phone_verified_at: z.string().nullable().optional(),
  language: z.string(),
  payment_status: z.string(),
  resume_expires_at: z.string(),
  completed_at: z.string().nullable(),
  answers: z.array(z.object({ question_code: z.string(), answer_score: z.number().int(), answer_option: z.string().nullable() })),
  result: z.object({
    total_score: z.number(),
    maturity_level: z.string(),
    category_scores: z.record(z.string(), categoryScoreSchema),
    calculated_at: z.string(),
  }).nullable(),
  payment: z.object({
    order_id: z.string().uuid(),
    order_status: z.string(),
    amount: z.number(),
    currency: z.string(),
    payment_id: z.string().uuid().nullable(),
    payment_status: z.string().nullable(),
    provider: z.string().nullable(),
    provider_status: z.string().nullable(),
    provider_reference: z.string().nullable(),
    invoice_payload: z.record(z.string(), z.json()).nullable(),
    expires_at: z.string().nullable(),
    ebarimt_ddtd: z.string().nullable().optional(),
    ebarimt_status: z.string().nullable().optional(),
    ebarimt_customer_reg_no: z.string().nullable().optional(),
    ebarimt_consumer_no: z.string().nullable().optional(),
  }).nullable(),
  report: z.object({ status: z.string(), generated_at: z.string().nullable(), attempts: z.number().int() }).nullable(),
});
export type QuickV2PublicDetail = z.infer<typeof quickV2PublicDetailSchema>;

export type QuickV2Stage = 'phone' | 'quiz' | 'contact' | 'payment' | 'result';

/** Where the customer continues after an assessment read. The phone check comes right after the fifteenth answer. */
export function quickV2StageFor(value: Pick<QuickV2PublicDetail, 'status' | 'payment_status' | 'answers' | 'verified_phone' | 'report'>, reportOnly = false): QuickV2Stage {
  if (value.payment_status === 'PAID' && value.report?.status === 'generated') return 'result';
  if (value.status === 'completed' || reportOnly) return 'payment';
  if (value.answers.length >= QUICK_V2_QUESTION_COUNT) return value.verified_phone ? 'contact' : 'phone';
  return 'quiz';
}
export type QuickV2Receipt = { ddtd: string; amount: number; vat: number | null; lottery: string | null; qrData: string | null; date: string | null };

export type QuickV2CategoryScore = z.infer<typeof categoryScoreSchema>;

export function quickV2BusinessLabel(code: string) {
  return quickV2BusinessTypes.find(([value]) => value === code)?.[1] ?? code;
}
export function quickV2Date(value: string | null) {
  return value ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ulaanbaatar' }).format(new Date(value)) : '—';
}
export function quickV2OrderedCategories(categories: Array<{ id: string; category_code: string; name_mn: string; display_order: number }>, scores: Record<string, QuickV2CategoryScore>) {
  return [...categories].sort((a, b) => a.display_order - b.display_order).map((category) => {
    const score = scores[category.category_code];
    if (!score) throw new Error('Ангиллын оноо бүрэн бус байна.');
    return { ...category, ...score };
  });
}
