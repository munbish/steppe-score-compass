import { PDFDocument, PDFFont, PDFPage, rgb, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { streamResponse } from '@lovable.dev/ai-gateway';
import { z } from 'zod';
import fontAsset from '@/assets/quick-report-font.ttf.asset.json';
import { quickV2AnswerOptions, quickV2BusinessLabel, quickV2MaturityLabels } from './quick-v2';

const categoryCodes = ['financial_management', 'food_cost_inventory', 'operations_safety', 'human_resources', 'customer_marketing', 'strategy'] as const;
const reportContentSchema = z.object({
  executive_summary: z.string().min(40).max(700),
  key_strengths: z.array(z.string().min(10).max(180)).length(3),
  major_weaknesses: z.array(z.string().min(10).max(180)).length(3),
  category_insights: z.array(z.object({
    category_code: z.enum(categoryCodes),
    findings: z.array(z.string().min(10).max(180)).length(2),
    recommendations: z.array(z.string().min(10).max(180)).length(2),
    priority_action: z.string().min(10).max(180),
  })).length(6),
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
  action_plan: z.array(z.object({
    week: z.number().int().min(1).max(4),
    focus: z.string().min(5).max(80),
    actions: z.array(z.string().min(10).max(160)).length(2),
  })).length(4),
  final_recommendations: z.string().min(40).max(600),
  investigation_notes: z.array(z.string().min(10).max(180)).length(2),
});
type ReportContent = z.infer<typeof reportContentSchema>;

const jsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['executive_summary', 'key_strengths', 'major_weaknesses', 'category_insights', 'priorities', 'action_plan', 'final_recommendations', 'investigation_notes'],
  properties: {
    executive_summary: { type: 'string', maxLength: 700 },
    key_strengths: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string', maxLength: 180 } },
    major_weaknesses: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string', maxLength: 180 } },
    category_insights: {
      type: 'array', minItems: 6, maxItems: 6,
      items: { type: 'object', additionalProperties: false, required: ['category_code', 'findings', 'recommendations', 'priority_action'], properties: {
        category_code: { type: 'string', enum: categoryCodes },
        findings: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'string', maxLength: 180 } },
        recommendations: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'string', maxLength: 180 } },
        priority_action: { type: 'string', maxLength: 180 },
      } },
    },
    priorities: {
      type: 'array', minItems: 5, maxItems: 5,
      items: { type: 'object', additionalProperties: false, required: ['rank', 'criterion_code', 'issue', 'evidence', 'business_impact', 'action', 'priority', 'timeframe'], properties: {
        rank: { type: 'integer', minimum: 1, maximum: 5 }, criterion_code: { type: 'string', pattern: '^Q(0[2-9]|1[0-5])$' },
        issue: { type: 'string', maxLength: 120 }, evidence: { type: 'string', maxLength: 160 }, business_impact: { type: 'string', maxLength: 160 }, action: { type: 'string', maxLength: 200 },
        priority: { type: 'string', enum: ['Яаралтай', 'Өндөр', 'Дунд'] }, timeframe: { type: 'string', maxLength: 40 },
      } },
    },
    action_plan: {
      type: 'array', minItems: 4, maxItems: 4,
      items: { type: 'object', additionalProperties: false, required: ['week', 'focus', 'actions'], properties: {
        week: { type: 'integer', minimum: 1, maximum: 4 }, focus: { type: 'string', maxLength: 80 }, actions: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'string', maxLength: 160 } },
      } },
    },
    final_recommendations: { type: 'string', maxLength: 600 },
    investigation_notes: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'string', maxLength: 180 } },
  },
} as const;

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
function drawText(page: PDFPage, text: string, x: number, y: number, font: PDFFont, size = 11, color: RGB = colors.charcoal, width = pageWidth - margin * 2, lineHeight = 1.45) {
  let cursor = y;
  for (const line of wrapLines(text, font, size, width)) {
    page.drawText(line, { x, y: cursor, font, size, color });
    cursor -= size * lineHeight;
  }
  return cursor;
}
function addPage(document: PDFDocument, font: PDFFont, pageNumber: number, title: string) {
  const page = document.addPage([pageWidth, pageHeight]);
  page.drawText('FOOD BIZ SCORE MONGOLIA', { x: margin, y: pageHeight - 38, font, size: 9, color: colors.purple });
  page.drawText(`${pageNumber} / 12`, { x: pageWidth - margin - 35, y: 26, font, size: 8, color: colors.muted });
  page.drawLine({ start: { x: margin, y: pageHeight - 52 }, end: { x: pageWidth - margin, y: pageHeight - 52 }, thickness: 0.6, color: colors.line });
  let y = pageHeight - 86;
  page.drawText(title, { x: margin, y, font, size: 22, color: colors.charcoal });
  y -= 34;
  return { page, y };
}
function drawBullets(page: PDFPage, items: string[], y: number, font: PDFFont, size = 10.5, color: RGB = colors.charcoal) {
  let cursor = y;
  for (const item of items) {
    page.drawCircle({ x: margin + 4, y: cursor + 4, size: 2.2, color: colors.purple });
    cursor = drawText(page, item, margin + 15, cursor, font, size, color, pageWidth - margin * 2 - 15) - 8;
  }
  return cursor;
}
function drawSectionLabel(page: PDFPage, text: string, y: number, font: PDFFont) {
  page.drawText(text.toUpperCase(), { x: margin, y, font, size: 9, color: colors.purple });
  return y - 21;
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

  const cover = document.addPage([pageWidth, pageHeight]);
  cover.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: colors.charcoal });
  cover.drawText('FOOD BIZ SCORE', { x: margin, y: pageHeight - 70, font, size: 17, color: colors.white });
  cover.drawText('MONGOLIA', { x: margin, y: pageHeight - 91, font, size: 9, color: rgb(0.75, 0.7, 0.94) });
  cover.drawText('БИЗНЕСИЙН ТҮРГЭН ҮНЭЛГЭЭ', { x: margin, y: pageHeight - 210, font, size: 11, color: rgb(0.75, 0.7, 0.94) });
  drawText(cover, input.businessName, margin, pageHeight - 255, font, 28, colors.white, pageWidth - margin * 2, 1.25);
  drawText(cover, quickV2BusinessLabel(input.businessType), margin, pageHeight - 330, font, 13, rgb(0.82, 0.8, 0.88));
  cover.drawCircle({ x: pageWidth / 2, y: 330, size: 94, color: colors.purple });
  const score = String(input.totalScore);
  cover.drawText(score, { x: pageWidth / 2 - font.widthOfTextAtSize(score, 50) / 2, y: 320, font, size: 50, color: colors.white });
  cover.drawText('/ 100', { x: pageWidth / 2 - 20, y: 292, font, size: 12, color: colors.white });
  cover.drawText(input.maturity, { x: margin, y: 165, font, size: 13, color: colors.white });
  cover.drawText(`Үнэлгээний ID: ${input.assessmentId}`, { x: margin, y: 125, font, size: 9, color: rgb(0.75, 0.74, 0.8) });
  cover.drawText(`Огноо: ${input.completedAt.slice(0, 10)}  ·  Аргачлал: ${input.methodology}`, { x: margin, y: 105, font, size: 9, color: rgb(0.75, 0.74, 0.8) });
  cover.drawText('1 / 12', { x: pageWidth - margin - 35, y: 26, font, size: 8, color: rgb(0.75, 0.74, 0.8) });

  let part = addPage(document, font, 2, 'Танилцуулга');
  let y = drawSectionLabel(part.page, 'Бизнесийн ерөнхий төлөв', part.y, font);
  y = drawText(part.page, input.content.executive_summary, margin, y, font, 12, colors.charcoal) - 24;
  y = drawSectionLabel(part.page, 'Гол давуу талууд', y, font);
  y = drawBullets(part.page, input.content.key_strengths, y, font) - 15;
  y = drawSectionLabel(part.page, 'Гол сул талууд', y, font);
  drawBullets(part.page, input.content.major_weaknesses, y, font);

  part = addPage(document, font, 3, 'Ерөнхий оноо ба ангиллууд');
  part.page.drawRectangle({ x: margin, y: part.y - 100, width: pageWidth - margin * 2, height: 100, color: colors.purpleLight });
  part.page.drawText(`${input.totalScore} / 100`, { x: margin + 22, y: part.y - 48, font, size: 29, color: colors.purple });
  part.page.drawText(`Төлөвшлийн түвшин: ${input.maturity}`, { x: margin + 22, y: part.y - 76, font, size: 11, color: colors.charcoal });
  y = part.y - 135;
  y = drawText(part.page, 'Бүрэн гүйцэтгэл: 15 / 15 асуулт · Оноо бодох 14 асуулт · Хамгийн их түүхий оноо: 42', margin, y, font, 10, colors.muted) - 22;
  for (const category of input.categories) {
    part.page.drawText(category.name_mn, { x: margin, y, font, size: 10, color: colors.charcoal });
    part.page.drawText(`${category.percent}%`, { x: pageWidth - margin - 45, y, font, size: 10, color: colors.charcoal });
    part.page.drawRectangle({ x: margin, y: y - 15, width: pageWidth - margin * 2, height: 7, color: colors.purpleLight });
    part.page.drawRectangle({ x: margin, y: y - 15, width: (pageWidth - margin * 2) * category.percent / 100, height: 7, color: colors.purple });
    y -= 54;
  }
  drawText(part.page, 'Ангиллын оноо = хариултын нийлбэр / ангиллын хамгийн их оноо × 100. Ерөнхий оноо = нийт хариултын оноо / 42 × 100, хамгийн ойрын бүхэл тоогоор.', margin, 66, font, 8.5, colors.muted);

  input.categories.forEach((category, index) => {
    const insight = input.content.category_insights.find((item) => item.category_code === category.category_code);
    if (!insight) throw new Error('AI category response is incomplete');
    const section = addPage(document, font, index + 4, category.name_mn);
    section.page.drawText(`${category.percent}%`, { x: margin, y: section.y - 6, font, size: 28, color: colors.purple });
    section.page.drawText(`Хариултын оноо: ${category.raw_score} / ${category.max_score}`, { x: margin + 120, y: section.y, font, size: 11, color: colors.muted });
    let cursor = section.y - 45;
    cursor = drawSectionLabel(section.page, 'Үнэлгээний дүгнэлт', cursor, font);
    cursor = drawBullets(section.page, insight.findings, cursor, font, 10.5) - 12;
    cursor = drawSectionLabel(section.page, 'Сайжруулах зөвлөмжүүд', cursor, font);
    cursor = drawBullets(section.page, insight.recommendations, cursor, font, 10.5) - 12;
    cursor = drawSectionLabel(section.page, 'Тэргүүлэх үйлдэл', cursor, font);
    drawText(section.page, insight.priority_action, margin, cursor, font, 11, colors.charcoal);
  });

  part = addPage(document, font, 10, 'Тэргүүлэх 5 сайжруулалт');
  y = part.y;
  for (const priority of [...input.content.priorities].sort((a, b) => a.rank - b.rank)) {
    part.page.drawRectangle({ x: margin, y: y - 100, width: pageWidth - margin * 2, height: 105, color: priority.rank <= 2 ? colors.purpleLight : rgb(0.97, 0.97, 0.98) });
    drawText(part.page, `${priority.rank}. ${priority.criterion_code} — ${priority.issue}`, margin + 12, y - 18, font, 10.5, colors.charcoal, pageWidth - margin * 2 - 24);
    drawText(part.page, `Нотолгоо: ${priority.evidence}`, margin + 12, y - 36, font, 8.5, colors.muted, pageWidth - margin * 2 - 24);
    drawText(part.page, `Нөлөө: ${priority.business_impact}  ·  Үйлдэл: ${priority.action}`, margin + 12, y - 62, font, 8.5, colors.charcoal, pageWidth - margin * 2 - 24);
    part.page.drawText(`${priority.priority} · ${priority.timeframe}`, { x: margin + 12, y: y - 91, font, size: 8.5, color: colors.purple });
    y -= 119;
  }

  part = addPage(document, font, 11, '30 хоногийн үйлдлийн төлөвлөгөө');
  y = part.y;
  for (const week of [...input.content.action_plan].sort((a, b) => a.week - b.week)) {
    part.page.drawText(`Долоо хоног ${week.week}`, { x: margin, y, font, size: 15, color: colors.purple });
    y -= 24;
    y = drawText(part.page, week.focus, margin, y, font, 11.5, colors.charcoal) - 10;
    y = drawBullets(part.page, week.actions, y, font, 10) - 22;
  }

  part = addPage(document, font, 12, 'Эцсийн зөвлөмж');
  y = drawText(part.page, input.content.final_recommendations, margin, part.y, font, 12) - 28;
  y = drawSectionLabel(part.page, 'Нэмэлтээр шалгах мэдээлэл', y, font);
  y = drawBullets(part.page, input.content.investigation_notes, y, font) - 24;
  y = drawSectionLabel(part.page, 'Дараагийн алхам', y, font);
  y = drawText(part.page, 'Дэлгэрэнгүй үнэлгээ, санхүүгийн үзүүлэлт ба мэргэжлийн зөвлөхийн дэмжлэг авах бол FOOD BIZ SCORE PROFESSIONAL үнэлгээг авч харьцуулна уу.', margin, y, font, 11) - 24;
  y = drawSectionLabel(part.page, 'Аргачлал ба хариуцлагын хязгаарлалт', y, font);
  drawText(part.page, 'Энэ тайлангийн оноог зөвхөн тогтмол томьёогоор тооцсон. AI зөвлөмжүүд хэрэглэгчийн хариулт ба тооцсон оноонд тулгуурласан ба санхүүгийн баталгаажсан баримт, аудитын дүгнэлт биш. Тайланд дурдагдаагүй орлого, ашиг, ажилтан, хэрэглэгчийн тоо эсвэл баталгаажсан гэрчилгээг таамаглаагүй.', margin, y, font, 9.5, colors.muted);

  return document.save();
}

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
    const savedContent = reportContentSchema.safeParse(existing?.report_content);
    let content: ReportContent;
    if (savedContent.success) {
      content = savedContent.data;
    } else {
      const stream = await streamResponse({
        model: 'openai/gpt-6.1-sol',
        instructions: 'Чи Монголын хоол үйлдвэрлэл, үйлчилгээний бизнесийн шинжээч. Зөвхөн Монгол хэлээр, товч бөгөөд хэрэгжүүлэх боломжтой зөвлөмж бич. Бүтэн JSON 18,000 тэмдэгтээс бага байх; schema-гийн maxLength, яг тогтсон array уртыг заавал сахи. Өгөгдсөн оноог өөрчлөхгүй, шинэ оноо тооцохгүй. Орлого, ашиг, хүнсний өртөг, ажилтан, хэрэглэгчийн тоо, гэрчилгээ зэрэг өгөгдөөгүй баримтыг битгий зохио. Зөвлөмж бүр жинхэнэ хариултын нотолгоотой бай. Хамгийн сул 5 хариултыг тэргүүлэх 5 ажил болгож, priorities бүрд тухайн Q02–Q15 criterion_code-г бич. category_insights нь зургаан ангилал бүрийг нэг удаа, зөв category_code-оор агуулна. priorities.rank 1–5 дараалсан, action_plan.week 1–4 дараалсан байна. AI зөвлөмж ба нэмэлт шалгах мэдээллийг тодорхой ялга.',
        input: JSON.stringify({ business_name: assessment.business_name, business_type: quickV2BusinessLabel(assessment.business_type), assessment_version: version, overall_score: result.data.total_score, maturity_level: result.data.maturity_level, categories: categoryInput, answers: evidence }),
        text: { format: { type: 'json_schema', name: 'food_biz_quick_report', schema: jsonSchema, strict: true } },
        max_output_tokens: 12000,
      }, { runId: assessmentId, metadata: { assessment_id: assessmentId } });
      let output = '';
      for await (const event of stream) {
        if (event.type === 'response.output_text.delta') output += event.delta;
      }
      content = reportContentSchema.parse(JSON.parse(output));
    }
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
    throw new Error('Тайлан үүсгэхэд алдаа гарлаа. Мэдээлэл хадгалагдсан тул дахин оролдох боломжтой.');
  }
}
