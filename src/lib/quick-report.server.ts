import { PDFDocument, PDFFont, PDFPage, rgb, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { streamResponse } from '@lovable.dev/ai-gateway';
import { z } from 'zod';
import fontAsset from '@/assets/quick-report-font.ttf.asset.json';
import { quickV2AnswerOptions, quickV2BusinessLabel, quickV2MaturityLabels } from './quick-v2';
import { dedupeRecommendations, selectQuickCandidates, type QuickCandidate } from './quick-recommendations';

const categoryCodes = ['financial_management', 'food_cost_inventory', 'operations_safety', 'human_resources', 'customer_marketing', 'strategy'] as const;
const categoryInsightSchema = z.object({
  category_code: z.enum(categoryCodes),
  findings: z.array(z.string().min(10).max(180)).length(2),
  recommendations: z.array(z.string().min(10).max(180)).min(1).max(2),
  priority_action: z.string().min(10).max(180),
});

// Legacy (first release) shape: still readable so earlier paid reports regenerate unchanged in substance.
const legacyContentSchema = z.object({
  executive_summary: z.string().min(40).max(700),
  key_strengths: z.array(z.string().min(10).max(180)).length(3),
  major_weaknesses: z.array(z.string().min(10).max(180)).length(3),
  category_insights: z.array(categoryInsightSchema).length(6),
  priorities: z.array(z.object({
    rank: z.number().int().min(1).max(5),
    criterion_code: z.string().regex(/^Q(0[2-9]|1[0-5])$/),
    issue: z.string().min(10).max(120),
    evidence: z.string().min(10).max(160),
    business_impact: z.string().min(10).max(160),
    action: z.string().min(10).max(200),
    priority: z.enum(['Яаралтай', 'Өндөр', 'Дунд']),
    timeframe: z.string().min(2).max(40),
  })).length(5),
  action_plan: z.array(z.object({ week: z.number().int().min(1).max(4), focus: z.string().min(5).max(80), actions: z.array(z.string().min(10).max(160)).length(2) })).length(4),
  final_recommendations: z.string().min(40).max(600),
  investigation_notes: z.array(z.string().min(10).max(180)).length(2),
});

// What the AI writes. Selection, question IDs, status, priority and timing are decided in code.
const aiContentSchema = z.object({
  executive_summary: z.string().min(40).max(700),
  key_strengths: z.array(z.string().min(10).max(180)).min(1).max(3),
  major_weaknesses: z.array(z.string().min(10).max(180)).max(3),
  category_insights: z.array(categoryInsightSchema).length(6),
  recommendations: z.array(z.object({
    recommendation_id: z.string().regex(/^R[1-5]$/),
    title: z.string().min(5).max(90),
    evidence: z.string().min(10).max(150),
    business_impact: z.string().min(10).max(180),
    recommended_action: z.string().min(10).max(200),
    success_measure: z.string().min(5).max(120),
  })).max(5),
  action_plan: z.array(z.object({
    week: z.number().int().min(1).max(4),
    focus: z.string().min(5).max(80),
    actions: z.array(z.object({
      action: z.string().min(10).max(160),
      responsible_role: z.string().min(2).max(60),
      deadline: z.string().min(2).max(40),
      success_indicator: z.string().min(5).max(120),
      recommendation_id: z.string().regex(/^R[1-5]$/).nullable(),
    })).min(1).max(3),
  })).length(4),
  final_recommendations: z.string().min(40).max(600),
  investigation_notes: z.array(z.string().min(10).max(180)).length(2),
});
type AiContent = z.infer<typeof aiContentSchema>;

// Stored report content (version 2): AI wording merged with deterministic fields.
const storedContentSchema = aiContentSchema.omit({ recommendations: true }).extend({
  content_version: z.literal(2),
  recommendations: z.array(z.object({
    recommendation_id: z.string(),
    title: z.string(),
    category: z.string(),
    related_question_ids: z.array(z.string()),
    current_status: z.string(),
    evidence: z.string(),
    business_impact: z.string(),
    recommended_action: z.string(),
    priority: z.string(),
    implementation_timeline: z.string(),
    success_measure: z.string(),
  })).max(5),
});
type ReportContent = z.infer<typeof storedContentSchema>;

function fromLegacy(legacy: z.infer<typeof legacyContentSchema>): ReportContent {
  const seen = new Set<string>();
  const unique = [...legacy.priorities].sort((a, b) => a.rank - b.rank).filter((item) => !seen.has(item.criterion_code) && seen.add(item.criterion_code));
  return {
    content_version: 2,
    executive_summary: legacy.executive_summary,
    key_strengths: legacy.key_strengths,
    major_weaknesses: legacy.major_weaknesses,
    category_insights: legacy.category_insights,
    recommendations: unique.map((item, index) => ({
      recommendation_id: `R${index + 1}`, title: item.issue, category: '', related_question_ids: [item.criterion_code], current_status: '',
      evidence: item.evidence, business_impact: item.business_impact, recommended_action: item.action, priority: item.priority, implementation_timeline: item.timeframe, success_measure: '',
    })),
    action_plan: legacy.action_plan.map((week) => ({ week: week.week, focus: week.focus, actions: week.actions.map((action) => ({ action, responsible_role: '', deadline: '', success_indicator: '', recommendation_id: null })) })),
    final_recommendations: legacy.final_recommendations,
    investigation_notes: legacy.investigation_notes,
  };
}

/** Joins AI wording to the code-selected candidates; rejects missing, invented or repeated cards. */
function mergeRecommendations(ai: AiContent, candidates: QuickCandidate[]): ReportContent {
  const texts = new Map(ai.recommendations.map((item) => [item.recommendation_id, item]));
  if (texts.size !== ai.recommendations.length || candidates.some((candidate) => !texts.has(candidate.recommendation_id)) || ai.recommendations.some((item) => !candidates.some((candidate) => candidate.recommendation_id === item.recommendation_id))) {
    throw new Error('AI recommendations do not match the selected findings');
  }
  const merged = candidates.map((candidate) => {
    const text = texts.get(candidate.recommendation_id)!;
    return {
      recommendation_id: candidate.recommendation_id, title: text.title, category: candidate.category, related_question_ids: candidate.related_question_ids,
      current_status: candidate.current_status, evidence: text.evidence, business_impact: text.business_impact, recommended_action: text.recommended_action,
      priority: candidate.priority, implementation_timeline: candidate.implementation_timeline, success_measure: text.success_measure,
    };
  });
  const recommendations = dedupeRecommendations(merged);
  const validIds = new Set(recommendations.map((item) => item.recommendation_id));
  const action_plan = ai.action_plan.map((week) => ({ ...week, actions: week.actions.map((action) => ({ ...action, recommendation_id: action.recommendation_id && validIds.has(action.recommendation_id) ? action.recommendation_id : null })) }));
  return { ...ai, content_version: 2, recommendations, action_plan };
}

const stringArray = (min: number, max: number, maxLength: number) => ({ type: 'array', minItems: min, maxItems: max, items: { type: 'string', maxLength } });
const jsonSchemaFor = (count: number) => ({
  type: 'object',
  additionalProperties: false,
  required: ['executive_summary', 'key_strengths', 'major_weaknesses', 'category_insights', 'recommendations', 'action_plan', 'final_recommendations', 'investigation_notes'],
  properties: {
    executive_summary: { type: 'string', maxLength: 700 },
    key_strengths: stringArray(1, 3, 180),
    major_weaknesses: stringArray(0, 3, 180),
    category_insights: {
      type: 'array', minItems: 6, maxItems: 6,
      items: { type: 'object', additionalProperties: false, required: ['category_code', 'findings', 'recommendations', 'priority_action'], properties: {
        category_code: { type: 'string', enum: categoryCodes },
        findings: stringArray(2, 2, 180),
        recommendations: stringArray(1, 2, 180),
        priority_action: { type: 'string', maxLength: 180 },
      } },
    },
    recommendations: {
      type: 'array', minItems: count, maxItems: count,
      items: { type: 'object', additionalProperties: false, required: ['recommendation_id', 'title', 'evidence', 'business_impact', 'recommended_action', 'success_measure'], properties: {
        recommendation_id: { type: 'string', pattern: '^R[1-5]$' },
        title: { type: 'string', maxLength: 90 }, evidence: { type: 'string', maxLength: 150 }, business_impact: { type: 'string', maxLength: 180 },
        recommended_action: { type: 'string', maxLength: 200 }, success_measure: { type: 'string', maxLength: 120 },
      } },
    },
    action_plan: {
      type: 'array', minItems: 4, maxItems: 4,
      items: { type: 'object', additionalProperties: false, required: ['week', 'focus', 'actions'], properties: {
        week: { type: 'integer', minimum: 1, maximum: 4 }, focus: { type: 'string', maxLength: 80 },
        actions: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'object', additionalProperties: false, required: ['action', 'responsible_role', 'deadline', 'success_indicator', 'recommendation_id'], properties: {
          action: { type: 'string', maxLength: 160 }, responsible_role: { type: 'string', maxLength: 60 }, deadline: { type: 'string', maxLength: 40 },
          success_indicator: { type: 'string', maxLength: 120 }, recommendation_id: { type: ['string', 'null'] },
        } } },
      } },
    },
    final_recommendations: { type: 'string', maxLength: 600 },
    investigation_notes: stringArray(2, 2, 180),
  },
});

export const quickReportInstructions = [
  'ҮҮРЭГ: Чи хоол үйлдвэрлэл, үйлчилгээний бизнесийн мэргэжлийн менежментийн зөвлөх. Санхүүгийн удирдлага, хүнсний өртгийн хяналт, хүнсний аюулгүй байдал, үйл ажиллагаа, хүний нөөц, бизнес хөгжлөөр мэргэшсэн.',
  'ЗОРИЛГО: Өгөгдсөн бодит хариултад тулгуурлан нотолгоонд суурилсан, товч, хэрэгжүүлэхүйц сайжруулалтын тайлан бич.',
  'ДҮРЭМ: 1) Үнэлгээний үр дүн бүү зохио. 2) Оноог бүү өөрчил, шинээр бүү тооц. 3) Зөвлөмжийг бүү давт: нэг асуудлыг нэг л газар бич. 4) Нотолгоо (evidence), бизнест үзүүлэх нөлөө (business_impact), хийх ажил (recommended_action)-ыг тусад нь бич; нэг мэдээллийг өөр талбарт бүү давт. 5) Энгийн бизнесийн хэлээр тайлбарла. 6) Практик, хэрэгжүүлэх боломжтой алхам санал болго. 7) Урт догол мөр бүү бич. 8) Байгалийн мэргэжлийн Монгол хэл ашигла. 9) Бодит эрсдэлээр эрэмбэл. 10) Өгөгдөөгүй орлого, ашиг, ажилтны нэр/тоо, хэрэглэгчийн тоо, гэрчилгээ зэргийг бүү таамагла.',
  'recommendations: зөвхөн selected_findings-д байгаа recommendation_id бүрд яг нэг бичлэг, өөр ID бүү нэм. title нь related_question_ids-ийн бодит асуудлыг нэрлэсэн үйлдэл хэлбэрийн гарчиг (асуултын кодгүй). evidence = тухайн хариулт юуг харуулж байгааг; business_impact = яагаад чухал; recommended_action = юу хийх; success_measure = хэмжигдэхүйц үр дүн.',
  'action_plan: 1-р долоо хоног — яаралтай эрсдэл бууруулах, үндсэн хяналт; 2 — санхүү, үйл ажиллагааны хяналт; 3 — баримтжуулалт, ажилтны хариуцлага, процесс; 4 — гүйцэтгэлийн хэмжилт, засах арга хэмжээ. Үйлдэл бүр холбогдох recommendation_id-тэй (холбоогүй бол null). responsible_role нь ерөнхий албан тушаал (жишээ нь эзэн/менежер, тогооч, нягтлан) — хүний нэр бүү бич.',
  'category_insights: зургаан ангилал тус бүрийг нэг удаа. Хуудас бүр шинэ мэдээлэл өгнө: дүгнэлт, тэргүүлэх 5, төлөвлөгөөнд ижил өгүүлбэр бүү давт. Хүчтэй бизнест хиймэл сул тал бүү бич.',
  'Хэт урт текст бүү бич, schema-гийн maxLength-ийг заавал сахи. Зөвхөн schema-д нийцсэн JSON буцаа.',
].join('\n');

const colors = {
  charcoal: rgb(0.13, 0.14, 0.16),
  purple: rgb(0.39, 0.27, 0.78),
  purpleLight: rgb(0.95, 0.93, 0.99),
  muted: rgb(0.42, 0.43, 0.47),
  line: rgb(0.88, 0.87, 0.91),
  white: rgb(1, 1, 1),
  green: rgb(0.18, 0.51, 0.43),
  gold: rgb(0.82, 0.63, 0.25),
};
const pageWidth = 595.28;
const pageHeight = 841.89;
const margin = 48;

function wrapLines(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) line = candidate;
      else { if (line) lines.push(line); line = word; }
    }
    lines.push(line);
  }
  return lines;
}
const contentBottom = 60;
const contentWidth = pageWidth - margin * 2;
const lineGap = 1.45;
const textHeight = (lines: number, size: number, lh = lineGap) => (lines ? (lines - 1) * size * lh + size : 0);

function drawText(page: PDFPage, text: string, x: number, y: number, font: PDFFont, size = 11, color: RGB = colors.charcoal, width = contentWidth, lh = lineGap) {
  let cursor = y;
  for (const line of wrapLines(text, font, size, width)) {
    page.drawText(line, { x, y: cursor, font, size, color });
    cursor -= size * lh;
  }
  return cursor;
}

/** Top-to-bottom writer that starts a continuation page instead of drawing past the margin. */
class Flow {
  page!: PDFPage;
  y = 0;
  constructor(private document: PDFDocument, private font: PDFFont, private title: string) { this.newPage(false); }
  newPage(continued = true) {
    this.page = this.document.addPage([pageWidth, pageHeight]);
    this.page.drawText('FOOD BIZ SCORE MONGOLIA', { x: margin, y: pageHeight - 38, font: this.font, size: 9, color: colors.purple });
    this.page.drawLine({ start: { x: margin, y: pageHeight - 52 }, end: { x: pageWidth - margin, y: pageHeight - 52 }, thickness: 0.6, color: colors.line });
    const heading = continued ? `${this.title} (үргэлжлэл)` : this.title;
    const size = continued ? 15 : 22;
    this.page.drawText(heading, { x: margin, y: pageHeight - 86, font: this.font, size, color: colors.charcoal });
    this.y = pageHeight - 86 - (continued ? 28 : 36);
  }
  ensure(height: number) { if (this.y - height < contentBottom) this.newPage(); }
  label(text: string) { this.ensure(40); this.page.drawText(text.toUpperCase(), { x: margin, y: this.y, font: this.font, size: 9, color: colors.purple }); this.y -= 20; }
  paragraph(text: string, size = 11, color: RGB = colors.charcoal, after = 14) {
    for (const line of wrapLines(text, this.font, size, contentWidth)) {
      this.ensure(size * lineGap);
      this.page.drawText(line, { x: margin, y: this.y, font: this.font, size, color });
      this.y -= size * lineGap;
    }
    this.y -= after;
  }
  bullets(items: string[], size = 10.5) {
    for (const item of items) {
      const lines = wrapLines(item, this.font, size, contentWidth - 15);
      this.ensure(textHeight(lines.length, size) + 8);
      this.page.drawCircle({ x: margin + 4, y: this.y + 3.5, size: 2.2, color: colors.purple });
      for (const line of lines) { this.page.drawText(line, { x: margin + 15, y: this.y, font: this.font, size, color: colors.charcoal }); this.y -= size * lineGap; }
      this.y -= 6;
    }
    this.y -= 8;
  }
}

const priorityColor = (priority: string) => (priority === 'Яаралтай' ? rgb(0.75, 0.22, 0.2) : priority === 'Өндөр' ? colors.gold : colors.green);

/** Measured, unsplittable recommendation card: header, three content sections, separate footer. */
function drawRecommendationCard(flow: Flow, font: PDFFont, index: number, item: ReportContent['recommendations'][number]) {
  const pad = 14;
  const inner = contentWidth - pad * 2;
  const titleSize = 11.5;
  const bodySize = 9.5;
  const labelSize = 7.5;
  const pillText = item.priority;
  const pillWidth = font.widthOfTextAtSize(pillText, 8) + 16;
  const codes = item.related_question_ids.join(', ');
  const titleLines = wrapLines(`${codes ? `${codes} — ` : ''}${item.title}`, font, titleSize, inner - 30 - pillWidth - 8);
  const sections = [
    ['Одоогийн байдал', item.current_status],
    ['Нотолгоо', item.evidence],
    ['Бизнест үзүүлэх нөлөө', item.business_impact],
    ['Санал болгох арга хэмжээ', item.recommended_action],
  ].filter(([, value]) => value).map(([label, value]) => ({ label: label!, lines: wrapLines(value!, font, bodySize, inner) }));
  const footerCols = [['Хэрэгжүүлэх хугацаа', item.implementation_timeline], ['Амжилтын хэмжүүр', item.success_measure]].filter(([, v]) => v);
  const colWidth = footerCols.length > 1 ? (inner - 16) / 2 : inner;
  const footerLines = footerCols.map(([, v]) => wrapLines(v!, font, 9, colWidth));
  const footerHeight = footerCols.length ? 12 + labelSize + 6 + textHeight(Math.max(...footerLines.map((l) => l.length)), 9) + 12 : 0;
  const headerHeight = textHeight(titleLines.length, titleSize, 1.3) + 14;
  const sectionsHeight = sections.reduce((sum, section) => sum + labelSize + 4 + textHeight(section.lines.length, bodySize) + 10, 0);
  const height = pad + headerHeight + sectionsHeight + (footerCols.length ? footerHeight : pad - 10);

  flow.ensure(height + 14);
  const page = flow.page;
  const top = flow.y;
  page.drawRectangle({ x: margin, y: top - height, width: contentWidth, height, color: rgb(0.985, 0.98, 0.995), borderColor: colors.line, borderWidth: 0.8 });
  page.drawRectangle({ x: margin, y: top - height, width: 3, height, color: priorityColor(item.priority) });
  let y = top - pad - titleSize + 2;
  page.drawCircle({ x: margin + pad + 9, y: y + 4, size: 10, color: colors.purple });
  const num = String(index);
  page.drawText(num, { x: margin + pad + 9 - font.widthOfTextAtSize(num, 10) / 2, y: y, font, size: 10, color: colors.white });
  page.drawRectangle({ x: pageWidth - margin - pad - pillWidth, y: y - 4, width: pillWidth, height: 15, color: priorityColor(item.priority) });
  page.drawText(pillText, { x: pageWidth - margin - pad - pillWidth + 8, y: y, font, size: 8, color: colors.white });
  for (const line of titleLines) { page.drawText(line, { x: margin + pad + 26, y, font, size: titleSize, color: colors.charcoal }); y -= titleSize * 1.3; }
  let sectionTop = top - pad - headerHeight;
  for (const section of sections) {
    const labelBaseline = sectionTop - labelSize;
    page.drawText(section.label.toUpperCase(), { x: margin + pad, y: labelBaseline, font, size: labelSize, color: colors.purple });
    let lineY = labelBaseline - 4 - bodySize;
    for (const line of section.lines) { page.drawText(line, { x: margin + pad, y: lineY, font, size: bodySize, color: colors.charcoal }); lineY -= bodySize * lineGap; }
    sectionTop -= labelSize + 4 + textHeight(section.lines.length, bodySize) + 10;
  }
  if (footerCols.length) {
    const footerTop = top - height + footerHeight;
    page.drawRectangle({ x: margin + 3, y: top - height, width: contentWidth - 3, height: footerHeight, color: colors.purpleLight });
    footerCols.forEach(([label], col) => {
      const x = margin + pad + col * (colWidth + 16);
      let fy = footerTop - 12 - labelSize;
      page.drawText(label!.toUpperCase(), { x, y: fy, font, size: labelSize, color: colors.purple });
      fy -= 6 + 9;
      for (const line of footerLines[col]!) { page.drawText(line, { x, y: fy, font, size: 9, color: colors.charcoal }); fy -= 9 * lineGap; }
    });
  }
  flow.y = top - height - 14;
}

async function buildPdf(input: {
  assessmentId: string;
  businessName: string;
  businessType: string;
  completedAt: string;
  totalScore: number;
  maturity: string;
  methodology: string;
  categories: Array<{ category_code: string; name_mn: string; percent: number; raw_score: number; max_score: number }>;
  content: ReportContent;
  origin: string;
}) {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const fontResponse = await fetch(new URL(fontAsset.url, input.origin));
  if (!fontResponse.ok) throw new Error('Report font could not be loaded');
  // Use the untouched source font: pre-subsetting removes glyph names needed by pdf-lib.
  const font = await document.embedFont(await fontResponse.arrayBuffer(), { subset: true });
  document.setTitle(`FOOD BIZ SCORE — ${input.businessName}`);
  document.setAuthor('FOOD BIZ SCORE MONGOLIA');
  document.setLanguage('mn-MN');
  const { content } = input;

  const cover = document.addPage([pageWidth, pageHeight]);
  cover.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: colors.charcoal });
  cover.drawText('FOOD BIZ SCORE', { x: margin, y: pageHeight - 70, font, size: 17, color: colors.white });
  cover.drawText('MONGOLIA', { x: margin, y: pageHeight - 91, font, size: 9, color: rgb(0.75, 0.7, 0.94) });
  cover.drawText('БИЗНЕСИЙН ТҮРГЭН ҮНЭЛГЭЭ', { x: margin, y: pageHeight - 210, font, size: 11, color: rgb(0.75, 0.7, 0.94) });
  const nameEnd = drawText(cover, input.businessName, margin, pageHeight - 255, font, 28, colors.white, contentWidth, 1.25);
  drawText(cover, quickV2BusinessLabel(input.businessType), margin, Math.min(pageHeight - 330, nameEnd - 14), font, 13, rgb(0.82, 0.8, 0.88));
  cover.drawCircle({ x: pageWidth / 2, y: 330, size: 94, color: colors.purple });
  const score = String(input.totalScore);
  cover.drawText(score, { x: pageWidth / 2 - font.widthOfTextAtSize(score, 50) / 2, y: 320, font, size: 50, color: colors.white });
  cover.drawText('/ 100', { x: pageWidth / 2 - font.widthOfTextAtSize('/ 100', 12) / 2, y: 292, font, size: 12, color: colors.white });
  cover.drawText(input.maturity, { x: margin, y: 165, font, size: 13, color: colors.white });
  cover.drawText(`Үнэлгээний ID: ${input.assessmentId}`, { x: margin, y: 125, font, size: 9, color: rgb(0.75, 0.74, 0.8) });
  cover.drawText(`Огноо: ${input.completedAt.slice(0, 10)}  ·  Аргачлал: ${input.methodology}`, { x: margin, y: 105, font, size: 9, color: rgb(0.75, 0.74, 0.8) });

  let flow = new Flow(document, font, 'Товч дүгнэлт');
  flow.label('Бизнесийн ерөнхий төлөв');
  flow.paragraph(content.executive_summary, 12, colors.charcoal, 20);
  flow.label('Гол давуу талууд');
  flow.bullets(content.key_strengths);
  if (content.major_weaknesses.length) { flow.label('Гол сул талууд'); flow.bullets(content.major_weaknesses); }

  flow = new Flow(document, font, 'Ерөнхий оноо ба ангиллууд');
  flow.page.drawRectangle({ x: margin, y: flow.y - 100, width: contentWidth, height: 100, color: colors.purpleLight });
  flow.page.drawText(`${input.totalScore} / 100`, { x: margin + 22, y: flow.y - 48, font, size: 29, color: colors.purple });
  flow.page.drawText(`Төлөвшлийн түвшин: ${input.maturity}`, { x: margin + 22, y: flow.y - 76, font, size: 11, color: colors.charcoal });
  flow.y -= 135;
  flow.paragraph('Бүрэн гүйцэтгэл: 15 / 15 асуулт · Оноо бодох 14 асуулт · Хамгийн их түүхий оноо: 42', 10, colors.muted, 18);
  for (const category of input.categories) {
    flow.ensure(54);
    const p = flow.page; const y = flow.y;
    p.drawText(category.name_mn, { x: margin, y, font, size: 10, color: colors.charcoal });
    p.drawText(`${category.percent}%`, { x: pageWidth - margin - font.widthOfTextAtSize(`${category.percent}%`, 10), y, font, size: 10, color: colors.charcoal });
    p.drawRectangle({ x: margin, y: y - 15, width: contentWidth, height: 7, color: colors.purpleLight });
    p.drawRectangle({ x: margin, y: y - 15, width: contentWidth * category.percent / 100, height: 7, color: colors.purple });
    flow.y -= 50;
  }
  flow.paragraph('Ангиллын оноо = хариултын нийлбэр / ангиллын хамгийн их оноо × 100. Ерөнхий оноо = нийт хариултын оноо / 42 × 100, хамгийн ойрын бүхэл тоогоор.', 8.5, colors.muted);

  for (const category of input.categories) {
    const insight = content.category_insights.find((item) => item.category_code === category.category_code);
    if (!insight) throw new Error('AI category response is incomplete');
    flow = new Flow(document, font, category.name_mn);
    flow.page.drawText(`${category.percent}%`, { x: margin, y: flow.y - 6, font, size: 28, color: colors.purple });
    flow.page.drawText(`Хариултын оноо: ${category.raw_score} / ${category.max_score}`, { x: margin + 120, y: flow.y, font, size: 11, color: colors.muted });
    flow.y -= 45;
    flow.label('Үнэлгээний дүгнэлт');
    flow.bullets(insight.findings);
    flow.label('Сайжруулах зөвлөмжүүд');
    flow.bullets(insight.recommendations);
    flow.label('Тэргүүлэх үйлдэл');
    flow.paragraph(insight.priority_action);
  }

  flow = new Flow(document, font, 'Тэргүүлэх сайжруулалтууд');
  if (!content.recommendations.length) {
    flow.paragraph('Хариултууд бүх чиглэлд хамгийн дээд түвшинд байгаа тул яаралтай сайжруулах асуудал илрээгүй. Одоогийн хяналт, бүртгэлээ тогтмол хадгалж, үр дүнгээ улирал бүр хэмжихийг зөвлөж байна.', 11);
  } else {
    flow.paragraph(`Таны хариултаас ${content.recommendations.length} ялгаатай сайжруулах боломж илэрлээ. Холбоотой асуултуудыг нэг асуудал болгон нэгтгэж, эрсдэлээр эрэмбэлсэн.`, 10, colors.muted, 16);
    content.recommendations.forEach((item, index) => drawRecommendationCard(flow, font, index + 1, item));
  }

  flow = new Flow(document, font, '30 хоногийн үйлдлийн төлөвлөгөө');
  for (const week of [...content.action_plan].sort((a, b) => a.week - b.week)) {
    flow.ensure(70);
    flow.page.drawText(`${week.week}-р долоо хоног`, { x: margin, y: flow.y, font, size: 14, color: colors.purple });
    flow.y -= 20;
    flow.paragraph(week.focus, 11, colors.charcoal, 8);
    for (const action of week.actions) {
      const meta = [action.responsible_role && `Хариуцагч: ${action.responsible_role}`, action.deadline && `Хугацаа: ${action.deadline}`, action.recommendation_id && `Холбоос: ${action.recommendation_id}`].filter(Boolean).join('  ·  ');
      const actionLines = wrapLines(action.action, font, 10, contentWidth - 15);
      const metaLines = meta ? wrapLines(meta, font, 8.5, contentWidth - 15) : [];
      const successLines = action.success_indicator ? wrapLines(`Амжилтын үзүүлэлт: ${action.success_indicator}`, font, 8.5, contentWidth - 15) : [];
      flow.ensure(textHeight(actionLines.length, 10) + (metaLines.length + successLines.length) * 8.5 * lineGap + 14);
      flow.page.drawCircle({ x: margin + 4, y: flow.y + 3.5, size: 2.2, color: colors.purple });
      for (const line of actionLines) { flow.page.drawText(line, { x: margin + 15, y: flow.y, font, size: 10, color: colors.charcoal }); flow.y -= 10 * lineGap; }
      for (const line of [...metaLines, ...successLines]) { flow.page.drawText(line, { x: margin + 15, y: flow.y, font, size: 8.5, color: colors.muted }); flow.y -= 8.5 * lineGap; }
      flow.y -= 8;
    }
    flow.y -= 12;
  }

  flow = new Flow(document, font, 'Эцсийн зөвлөмж');
  flow.paragraph(content.final_recommendations, 12, colors.charcoal, 24);
  flow.label('Нэмэлтээр шалгах мэдээлэл');
  flow.bullets(content.investigation_notes);
  flow.label('Дараагийн алхам');
  flow.paragraph('Дэлгэрэнгүй үнэлгээ, санхүүгийн үзүүлэлт ба мэргэжлийн зөвлөхийн дэмжлэг авах бол FOOD BIZ SCORE PROFESSIONAL үнэлгээг авч харьцуулна уу.', 11, colors.charcoal, 20);
  flow.label('Аргачлал ба хариуцлагын хязгаарлалт');
  flow.paragraph('Энэ тайлангийн оноог зөвхөн тогтмол томьёогоор тооцсон. Тэргүүлэх сайжруулалтыг хамгийн сул хариултуудаас эрсдэлийн дарааллаар сонгож, ижил асуудлыг нэгтгэсэн. AI зөвлөмжүүд хэрэглэгчийн хариулт ба тооцсон оноонд тулгуурласан бөгөөд санхүүгийн баталгаажсан баримт, аудитын дүгнэлт биш. Тайланд дурдагдаагүй орлого, ашиг, ажилтан, хэрэглэгчийн тоо эсвэл баталгаажсан гэрчилгээг таамаглаагүй.', 9.5, colors.muted);

  const pages = document.getPages();
  pages.forEach((page, index) => {
    const label = `${index + 1} / ${pages.length}`;
    page.drawText(label, { x: pageWidth - margin - font.widthOfTextAtSize(label, 8), y: 26, font, size: 8, color: index === 0 ? rgb(0.75, 0.74, 0.8) : colors.muted });
  });
  return document.save();
}

export const quickReportTestHooks = { buildPdf, mergeRecommendations, fromLegacy, aiContentSchema, storedContentSchema };

export async function generateQuickReportForAssessment(assessmentId: string, origin: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: assessment } = await supabaseAdmin.from('quick_assessments').select('id,business_name,business_type,completed_at,payment_status,status,scoring_version').eq('id', assessmentId).in('scoring_version', ['quick-2.0', 'quick-2.1']).single();
  if (!assessment) throw new Error('Үнэлгээ олдсонгүй.');
  const version = assessment.scoring_version;
  const { data: existing } = await supabaseAdmin.from('quick_report_records').select('report_status,report_content').eq('assessment_id', assessmentId).eq('report_version', version).maybeSingle();
  if (existing?.report_status === 'generated') return;
  const { data: claimed, error: claimError } = await supabaseAdmin.rpc('claim_quick_report', { _assessment_id: assessmentId });
  if (claimError || !claimed) throw new Error('Тайлан үүсгэх эрх бэлэн биш эсвэл үүсгэлт үргэлжилж байна.');
  try {
    const [criteria, answers, result, categories] = await Promise.all([
      supabaseAdmin.from('quick_scoring_criteria').select('id,criterion_code,question_mn,scoring_guidance,category_id,display_order').eq('scoring_version', version).order('display_order').limit(15),
      supabaseAdmin.from('quick_assessment_answers').select('criterion_id,answer_score,answer_option').eq('assessment_id', assessmentId).order('criterion_id').limit(15),
      supabaseAdmin.from('quick_score_results').select('total_score,maturity_level,category_scores').eq('assessment_id', assessmentId).single(),
      supabaseAdmin.from('quick_scoring_categories').select('category_code,name_mn,display_order').eq('scoring_version', version).order('display_order').limit(6),
    ]);
    if (criteria.error || answers.error || result.error || categories.error || assessment.payment_status !== 'PAID' || assessment.status !== 'completed' || criteria.data.length !== 15 || answers.data.length !== 15) throw new Error('Paid assessment data is incomplete');
    const answerMap = new Map(answers.data.map((answer) => [answer.criterion_id, answer]));
    const evidence = criteria.data.map((question) => {
      const answer = answerMap.get(question.id);
      return {
        question_id: question.criterion_code,
        question: question.question_mn,
        answer: question.criterion_code === 'Q01' ? quickV2BusinessLabel(answer?.answer_option ?? assessment.business_type) : quickV2AnswerOptions(question.scoring_guidance)[answer?.answer_score ?? 0]?.label ?? '',
        answer_score: question.criterion_code === 'Q01' ? null : answer?.answer_score,
      };
    });
    const categoryScores = result.data.category_scores as Record<string, { percent: number; raw_score: number; max_score: number }>;
    const categoryInput = categories.data.map((category) => ({ ...category, ...categoryScores[category.category_code]! }));
    const candidates = selectQuickCandidates(evidence);
    const savedContent = storedContentSchema.safeParse(existing?.report_content);
    const legacyContent = savedContent.success ? null : legacyContentSchema.safeParse(existing?.report_content);
    let content: ReportContent;
    if (savedContent.success) {
      content = savedContent.data;
    } else if (legacyContent?.success) {
      content = fromLegacy(legacyContent.data);
    } else {
      // Shared guard: customer retries must not bypass a recovery credit/access pause.
      const { data: recoveryControl, error: recoveryControlError } = await supabaseAdmin.from('quick_report_recovery_controls').select('paused_reason,next_run_at').eq('id', true).single();
      if (recoveryControlError) throw new Error('Could not read report generation availability');
      if (recoveryControl.paused_reason || recoveryControl.next_run_at && Date.parse(recoveryControl.next_run_at) > Date.now()) throw new Error('Report generation is paused for review or deferred');
      const stream = await streamResponse({
        model: 'openai/gpt-6.1-sol',
        instructions: quickReportInstructions,
        input: JSON.stringify({
          business_name: assessment.business_name, business_type: quickV2BusinessLabel(assessment.business_type), assessment_version: version,
          overall_score: result.data.total_score, maturity_level: result.data.maturity_level, categories: categoryInput, answers: evidence,
          selected_findings: candidates.map(({ recommendation_id, theme_label, category, related_question_ids, current_status, priority, implementation_timeline, evidence_answers }) => ({ recommendation_id, problem: theme_label, category, related_question_ids, current_status, priority, implementation_timeline, evidence_answers })),
        }),
        text: { format: { type: 'json_schema', name: 'food_biz_quick_report', schema: jsonSchemaFor(candidates.length), strict: true } },
        max_output_tokens: 12000,
      }, { runId: assessmentId, metadata: { assessment_id: assessmentId } });
      let output = '';
      for await (const event of stream) {
        if (event.type === 'response.output_text.delta') output += event.delta;
      }
      content = mergeRecommendations(aiContentSchema.parse(JSON.parse(output)), candidates);
    }
    // Save successful AI output before rendering/uploading: recovery can reuse it without another model call.
    const { error: contentError } = await supabaseAdmin.from('quick_report_records').update({ report_content: content }).eq('assessment_id', assessmentId).eq('report_version', version).eq('report_status', 'generating');
    if (contentError) throw new Error('Report content save failed');
    const pdf = await buildPdf({
      assessmentId,
      businessName: assessment.business_name,
      businessType: assessment.business_type,
      completedAt: assessment.completed_at ?? new Date().toISOString(),
      totalScore: result.data.total_score,
      maturity: quickV2MaturityLabels[result.data.maturity_level] ?? result.data.maturity_level,
      methodology: `Quick Score ${version.replace('quick-', '')}`,
      categories: categoryInput,
      content,
      origin,
    });
    const path = `${assessmentId}/${version}.pdf`;
    const { error: uploadError } = await supabaseAdmin.storage.from('quick-reports').upload(path, pdf, { contentType: 'application/pdf', upsert: true });
    if (uploadError) throw new Error('PDF storage failed');
    const { error: updateError } = await supabaseAdmin.from('quick_report_records').update({ report_status: 'generated', report_storage_path: path, report_content: content, generated_at: new Date().toISOString(), last_error: null }).eq('assessment_id', assessmentId).eq('report_version', version).eq('report_status', 'generating');
    if (updateError) throw new Error('Report completion failed');
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : 'Unknown report generation failure';
    await supabaseAdmin.from('quick_report_records').update({ report_status: 'failed', last_error: message }).eq('assessment_id', assessmentId).eq('report_version', version).eq('report_status', 'generating');
    throw new Error('Тайлан үүсгэхэд алдаа гарлаа. Мэдээлэл хадгалагдсан тул дахин оролдох боломжтой.', { cause: error });
  }
}
