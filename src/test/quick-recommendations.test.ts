import { describe, expect, it } from 'vitest';
import { dedupeRecommendations, selectQuickCandidates, type QuickEvidence } from '@/lib/quick-recommendations';

const ids = ['Q02','Q03','Q04','Q05','Q06','Q07','Q08','Q09','Q10','Q11','Q12','Q13','Q14','Q15'];
const answers = (scores: Record<string, number>, base = 3): QuickEvidence[] => ids.map((id) => ({ question_id: id, question: id, answer: `ans${scores[id] ?? base}`, answer_score: scores[id] ?? base }));

describe('Quick Score Top 5 selection', () => {
  it('A: food-safety weakness ranks first and safety is one card', () => {
    const r = selectQuickCandidates(answers({ Q09: 0, Q08: 1 }));
    expect(r.map((c) => c.related_question_ids)).toEqual([['Q09'], ['Q08']]);
    expect(r[0]!.priority).toBe('Яаралтай');
  });
  it('B: related finance questions merge into one problem, no duplicates', () => {
    const r = selectQuickCandidates(answers({ Q02: 0, Q03: 1, Q04: 0 }));
    expect(r).toHaveLength(2);
    expect(r[0]!.related_question_ids).toEqual(['Q02', 'Q03']);
    expect(r[1]!.related_question_ids).toEqual(['Q04']);
  });
  it('C: inventory and waste merge; costing stays a separate problem', () => {
    const r = selectQuickCandidates(answers({ Q05: 1, Q06: 1, Q07: 2 }));
    expect(r.map((c) => c.theme)).toEqual(['inventory_waste', 'food_costing']);
  });
  it('D: weaknesses everywhere give exactly five distinct problems', () => {
    const r = selectQuickCandidates(answers({}, 1));
    expect(r).toHaveLength(5);
    expect(new Set(r.map((c) => c.theme)).size).toBe(5);
    expect(r.flatMap((c) => c.related_question_ids)).toHaveLength(new Set(r.flatMap((c) => c.related_question_ids)).size);
    expect(r[0]!.theme).toBe('food_safety');
  });
  it('E: a strong business gets no artificial findings', () => {
    expect(selectQuickCandidates(answers({}))).toEqual([]);
  });
  it('ignores the unscored business-type question', () => {
    const e = answers({}); e.unshift({ question_id: 'Q01', question: 'type', answer: 'Кафе', answer_score: null });
    expect(selectQuickCandidates(e)).toEqual([]);
  });
  it('drops an AI card that repeats an earlier one', () => {
    const r = dedupeRecommendations([
      { title: 'Өдөр тутмын эрүүл ахуйн хяналтыг тогтмолжуулах', recommended_action: 'Өдөр тутмын шалгах хуудас нэвтрүүлэх' },
      { title: 'Эрүүл ахуйн өдөр тутмын хяналтыг тогтмолжуулах', recommended_action: 'Шалгах хуудас өдөр тутмын нэвтрүүлэх' },
      { title: 'Мөнгөн урсгалын долоо хоногийн тайлан', recommended_action: 'Төлбөрийн хуваарь гаргах' },
    ]);
    expect(r).toHaveLength(2);
  });
});
