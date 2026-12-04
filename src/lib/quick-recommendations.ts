// Deterministic Top-5 selection for Quick Score 2.x reports.
// Related questions are grouped into one underlying business problem so a report
// can never show two cards for the same issue; the AI only writes wording.

export type QuickEvidence = { question_id: string; question: string; answer: string; answer_score: number | null | undefined };

type Theme = { code: string; group: number; category: string; label: string; questions: string[] };

// group: 1 food safety, 2 finance & cash flow, 3 food cost & inventory, 4 operations, 5 people/customer/strategy
export const quickThemes: Theme[] = [
  { code: 'food_safety', group: 1, category: 'operations_safety', label: 'Хүнсний аюулгүй байдал, эрүүл ахуй', questions: ['Q09'] },
  { code: 'bookkeeping_profit', group: 2, category: 'financial_management', label: 'Орлого, зарлагын бүртгэл ба ашиг, алдагдлын тооцоо', questions: ['Q02', 'Q03'] },
  { code: 'cash_flow', group: 2, category: 'financial_management', label: 'Мөнгөн урсгал, төлбөрийн чадвар', questions: ['Q04'] },
  { code: 'food_costing', group: 3, category: 'food_cost_inventory', label: 'Орцын өртгийн тооцоо', questions: ['Q05'] },
  { code: 'inventory_waste', group: 3, category: 'food_cost_inventory', label: 'Нөөцийн бүртгэл, хаягдлын хяналт', questions: ['Q06', 'Q07'] },
  { code: 'standard_procedures', group: 4, category: 'operations_safety', label: 'Үйл ажиллагааны стандарт, зааварчилгаа', questions: ['Q08'] },
  { code: 'people', group: 5, category: 'human_resources', label: 'Ажилтны үүрэг, сургалт, гүйцэтгэл', questions: ['Q10', 'Q11'] },
  { code: 'customer_feedback', group: 5, category: 'customer_marketing', label: 'Хэрэглэгчийн санал, сэтгэл ханамж', questions: ['Q12'] },
  { code: 'sales_marketing', group: 5, category: 'customer_marketing', label: 'Борлуулалт, маркетингийн төлөвлөлт ба хэмжилт', questions: ['Q13', 'Q14'] },
  { code: 'strategy', group: 5, category: 'strategy', label: 'Хөгжлийн зорилго, KPI', questions: ['Q15'] },
];

export const QUICK_MAX_ANSWER = 3;
export type QuickPriority = 'Яаралтай' | 'Өндөр' | 'Дунд';

export type QuickCandidate = {
  recommendation_id: string;
  theme: string;
  theme_label: string;
  category: string;
  related_question_ids: string[];
  current_status: string;
  priority: QuickPriority;
  implementation_timeline: string;
  evidence_answers: Array<{ question_id: string; question: string; answer: string }>;
};

const priorityFor = (score: number): QuickPriority => (score === 0 ? 'Яаралтай' : score === 1 ? 'Өндөр' : 'Дунд');
const timelineFor: Record<QuickPriority, string> = { 'Яаралтай': '1–7 хоног', 'Өндөр': '1–2 долоо хоног', 'Дунд': '2–4 долоо хоног' };

/** Up to five distinct improvement opportunities; only answers below the top level count as findings. */
export function selectQuickCandidates(evidence: QuickEvidence[], limit = 5): QuickCandidate[] {
  const byId = new Map(evidence.map((item) => [item.question_id, item]));
  const ranked = quickThemes.flatMap((theme) => {
    const weak = theme.questions
      .map((id) => byId.get(id))
      .filter((item): item is QuickEvidence & { answer_score: number } => typeof item?.answer_score === 'number' && item.answer_score < QUICK_MAX_ANSWER);
    if (!weak.length) return [];
    const worst = weak.reduce((a, b) => (b.answer_score < a.answer_score ? b : a));
    return [{ theme, weak, worst, score: worst.answer_score }];
  });
  // Severity first (lower answer = higher risk), then business-risk group, then weak-question count.
  ranked.sort((a, b) => a.score - b.score || a.theme.group - b.theme.group || b.weak.length - a.weak.length);
  return ranked.slice(0, limit).map(({ theme, weak, worst, score }, index) => {
    const priority = priorityFor(score);
    return {
      recommendation_id: `R${index + 1}`,
      theme: theme.code,
      theme_label: theme.label,
      category: theme.category,
      related_question_ids: weak.map((item) => item.question_id),
      current_status: worst.answer,
      priority,
      implementation_timeline: timelineFor[priority],
      evidence_answers: weak.map(({ question_id, question, answer }) => ({ question_id, question, answer })),
    };
  });
}

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((word) => word.length > 3).map((word) => word.slice(0, 6));

/** Word-stem overlap (0–1) used as a safety net against AI wording that repeats another card. */
export function textSimilarity(a: string, b: string) {
  const left = new Set(normalize(a));
  const right = new Set(normalize(b));
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared += 1;
  return shared / Math.min(left.size, right.size);
}

/**
 * Safety net only: problems are already distinct by theme, so a later card is dropped
 * just when its title nearly repeats an earlier one.
 */
export function dedupeRecommendations<T extends { title: string; recommended_action: string }>(items: T[], threshold = 0.8): T[] {
  const kept: T[] = [];
  for (const item of items) {
    const duplicate = kept.some((other) => textSimilarity(item.title, other.title) >= threshold);
    if (!duplicate) kept.push(item);
  }
  return kept;
}
