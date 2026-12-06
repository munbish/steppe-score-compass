import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Copy, CreditCard, Download, FileText, LoaderCircle, LockKeyhole, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Brand } from './app-shell';
import { QuickStartButton } from './quick-start-button';
import { QuickPhoneGate } from './quick-phone-gate';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { requestQuickEmailVerification, resendQuickReportEmail } from '@/lib/quick-email.functions';
import type { Database } from '@/integrations/supabase/types';
import { quickV2AnswerOptions, quickV2BusinessLabel, quickV2BusinessTypes, quickV2Date, quickV2MaturityLabels, quickV2OrderedCategories, quickV2StageFor, type QuickV2PublicDetail } from '@/lib/quick-v2';
import { approveQuickV2MockPayment, completeQuickV2Assessment, createQuickV2Invoice, downloadQuickV2Report, generateQuickV2Report, getQuickV2Assessment, getQuickV2Definitions, saveQuickV2Answer, verifyQuickV2Payment } from '@/lib/quick-v2.functions';

type Definitions = {
  categories: Database['public']['Tables']['quick_scoring_categories']['Row'][];
  criteria: Database['public']['Tables']['quick_scoring_criteria']['Row'][];
};
type AnswerMap = Record<string, { answer_score: number; answer_option: string | null }>;
type Stage = 'loading' | 'phone' | 'quiz' | 'contact' | 'payment' | 'result' | 'missing';

export function QuickV2Flow({ id, reportOnly = false }: { id: string; reportOnly?: boolean }) {
  const [token, setToken] = useState('');
  const [detail, setDetail] = useState<QuickV2PublicDetail | null>(null);
  const [definitions, setDefinitions] = useState<Definitions | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<Stage>('loading');
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [qr, setQr] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [reportConsent, setReportConsent] = useState(false);
  const [reportConnectionError, setReportConnectionError] = useState(false);
  const fetchDetail = useServerFn(getQuickV2Assessment);
  const fetchDefinitions = useServerFn(getQuickV2Definitions);
  const saveAnswer = useServerFn(saveQuickV2Answer);
  const complete = useServerFn(completeQuickV2Assessment);
  const createInvoice = useServerFn(createQuickV2Invoice);
  const verify = useServerFn(verifyQuickV2Payment);
  const approveMock = useServerFn(approveQuickV2MockPayment);
  const generate = useServerFn(generateQuickV2Report);
  const download = useServerFn(downloadQuickV2Report);
  const requestEmail = useServerFn(requestQuickEmailVerification);
  const resendEmail = useServerFn(resendQuickReportEmail);

  useEffect(() => {
    const hashToken = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('key');
    const stored = sessionStorage.getItem(`foodbiz-quick-${id}`);
    const value = hashToken ?? stored ?? '';
    if (hashToken) {
      sessionStorage.setItem(`foodbiz-quick-${id}`, hashToken);
      window.history.replaceState(null, '', window.location.pathname);
    }
    setToken(value);
    if (!value) setStage('missing');
  }, [id]);

  const applyDetail = useCallback((value: QuickV2PublicDetail) => {
    setDetail(value);
    setAnswers(Object.fromEntries(value.answers.map((answer) => [answer.question_code, { answer_score: answer.answer_score, answer_option: answer.answer_option }])));
    setStep(Math.min(14, Math.max(0, value.current_question - 1)));
    setCustomerName(value.customer_name ?? '');
    setBusinessName(value.customer_name ? value.business_name : '');
    setEmail(value.customer_email ?? '');
    setPhone(value.customer_phone ?? value.verified_phone ?? '');
    setStage(quickV2StageFor(value, reportOnly));
  }, [reportOnly]);

  const load = useCallback(async () => {
    if (!token) return;
    setStage('loading');
    try {
      const [assessment, defs] = await Promise.all([fetchDetail({ data: { id, token } }), fetchDefinitions()]);
      setDefinitions(defs);
      applyDetail(assessment);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Үнэлгээ уншигдсангүй.');
      setStage('missing');
    }
  }, [applyDetail, fetchDefinitions, fetchDetail, id, token]);
  useEffect(() => { if (token) void load(); }, [load, token]);

  const qrText = detail?.payment?.invoice_payload?.['qr_text'];
  const qrImage = detail?.payment?.invoice_payload?.['qr_image'];
  const rawUrls = detail?.payment?.invoice_payload?.['urls'];
  const bankLinks = Array.isArray(rawUrls) ? rawUrls.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const { name, logo, link } = item as Record<string, unknown>;
    return typeof name === 'string' && typeof link === 'string' && /^[a-z][a-z0-9+.-]*:/i.test(link) && !/^(javascript|data):/i.test(link) ? [{ name, link, logo: typeof logo === 'string' && logo.startsWith('https://') ? logo : '' }] : [];
  }) : [];
  useEffect(() => {
    setQr('');
    if (typeof qrImage === 'string' && qrImage) { setQr(qrImage.startsWith('data:') ? qrImage : `data:image/png;base64,${qrImage}`); return; }
    if (typeof qrText !== 'string' || !qrText) return;
    let active = true;
    void import('qrcode').then((QRCode) => QRCode.toDataURL(qrText, { width: 280, margin: 1 })).then((url) => { if (active) setQr(url); }).catch(() => toast.error('QR зураг үүсгэхэд алдаа гарлаа.'));
    return () => { active = false; };
  }, [qrText, qrImage]);

  const pollable = stage === 'payment' && detail?.payment?.provider === 'qpay' && !!detail.payment.payment_id && detail.payment_status !== 'PAID';
  useEffect(() => {
    if (!pollable || !token) return;
    let stopped = false; let timer: ReturnType<typeof setTimeout>; const started = Date.now();
    const tick = async () => {
      if (stopped || Date.now() - started > 15 * 60 * 1000) return;
      try { const result = await verify({ data: { id, token } }); if (!stopped) applyDetail(result); if (result.payment_status === 'PAID') return; } catch { /* keep polling quietly */ }
      if (!stopped) timer = setTimeout(() => void tick(), 3000);
    };
    timer = setTimeout(() => void tick(), 3000);
    return () => { stopped = true; clearTimeout(timer); };
  }, [pollable, token, id, verify, applyDetail]);

  const paid = detail?.payment_status === 'PAID';
  const reportStatus = detail?.report?.status;
  useEffect(() => {
    if (!paid || !token || reportStatus === 'failed' || reportStatus === 'interrupted' || (reportStatus === 'generated' && (!detail?.email?.verified || ['SENT', 'FAILED', 'SUPPRESSED', 'BOUNCED'].includes(detail.email.status)))) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.now();
    const run = async () => {
      try {
        const value = await fetchDetail({ data: { id, token } });
        setReportConnectionError(false);
        if (!stopped) applyDetail(value);
        if (['failed', 'interrupted'].includes(value.report?.status ?? '') || (value.report?.status === 'generated' && (!value.email?.verified || ['SENT', 'FAILED', 'SUPPRESSED', 'BOUNCED'].includes(value.email.status)))) return;
      } catch {
        if (!stopped) setReportConnectionError(true);
      }
      if (!stopped && Date.now() - started < 15 * 60 * 1000) timer = setTimeout(() => void run(), 15000);
      else if (!stopped) setReportConnectionError(true);
    };
    void run();
    return () => { stopped = true; clearTimeout(timer); };
  }, [paid, token, reportStatus, detail?.email?.status, detail?.email?.verified, id, fetchDetail, applyDetail]);

  const answered = Object.keys(answers).length;
  const current = definitions?.criteria[step];
  const currentAnswer = current ? answers[current.criterion_code] : undefined;
  const selectedOption = current?.criterion_code === 'Q01' ? currentAnswer?.answer_option : undefined;
  const selectedScore = current?.criterion_code !== 'Q01' ? currentAnswer?.answer_score : undefined;

  async function selectAnswer(value: number | string) {
    if (!current || !token || busy) return;
    const previous = answers[current.criterion_code];
    const next = current.criterion_code === 'Q01'
      ? { answer_score: 0, answer_option: String(value) }
      : { answer_score: Number(value), answer_option: null };
    setAnswers((all) => ({ ...all, [current.criterion_code]: next }));
    setSaveState('saving');
    try {
      await saveAnswer({ data: { id, token, question_code: current.criterion_code, current_question: Math.min(15, step + 2), answer_score: current.criterion_code === 'Q01' ? undefined : Number(value), answer_option: current.criterion_code === 'Q01' ? String(value) as typeof quickV2BusinessTypes[number][0] : undefined } });
      if (current.criterion_code === 'Q01') setDetail((old) => old ? { ...old, business_type: String(value) as QuickV2PublicDetail['business_type'] } : old);
      setSaveState('saved');
      // Once the fifteenth answer is stored, the phone confirmation takes over immediately.
      if (step === 14 && !detail?.verified_phone && Object.keys({ ...answers, [current.criterion_code]: next }).length === 15) {
        setStage('phone');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (error) {
      setAnswers((all) => {
        const copy = { ...all };
        if (previous) copy[current.criterion_code] = previous; else delete copy[current.criterion_code];
        return copy;
      });
      setSaveState('error');
      toast.error(error instanceof Error ? error.message : 'Хариулт хадгалагдсангүй.');
    }
  }
  function next() {
    if (!current || !currentAnswer || saveState === 'saving') return;
    if (step < 14) { setStep(step + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (answered === 15) setStage(detail?.verified_phone ? 'contact' : 'phone');
    else toast.error('Бүх 15 асуултад хариулна уу.');
  }
  async function submitContact(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    if (!privacy || !reportConsent) { toast.error('Нууцлал болон тайлан илгээх зөвшөөрлийг сонгоно уу.'); return; }
    setBusy(true);
    try {
      const result = await complete({ data: { id, token, customer_name: customerName, business_name: businessName, customer_email: email, customer_phone: phone.trim(), privacy_accepted: privacy, report_accepted: reportConsent } });
      applyDetail(result);
      setStage('payment');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Мэдээлэл хадгалагдсангүй.'); }
    finally { setBusy(false); }
  }
  async function ensureInvoice() {
    if (!token) return;
    setBusy(true);
    try { applyDetail(await createInvoice({ data: { id, token } })); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Нэхэмжлэл үүсгэсэнгүй.'); }
    finally { setBusy(false); }
  }
  async function checkPayment(mock: boolean) {
    if (!token) return;
    setBusy(true);
    try {
      const result = mock ? await approveMock({ data: { id, token } }) : await verify({ data: { id, token } });
      applyDetail(result);
      if (result.payment_status !== 'PAID') toast.info('Төлбөр хараахан баталгаажаагүй байна. Төлсний дараа дахин шалгана уу.');
      else if (result.report?.status === 'generated') toast.success('Таны тайлан бэлэн боллоо.');
      else toast.info('Төлбөр баталгаажлаа. Тайлан үүсгэх төлвийг шалгана уу.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Төлбөр шалгахад алдаа гарлаа.');
      try { applyDetail(await fetchDetail({ data: { id, token } })); } catch { /* original error remains visible */ }
    } finally { setBusy(false); }
  }
  async function retryReport() {
    if (!token) return;
    setBusy(true);
    try { applyDetail(await generate({ data: { id, token } })); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Тайлан үүсгэсэнгүй.'); }
    finally { setBusy(false); }
  }
  async function downloadReport() {
    if (!token) return;
    setBusy(true);
    try {
      const result = await download({ data: { id, token } });
      const anchor = document.createElement('a');
      anchor.href = result.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener';
      anchor.click();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Тайлан татахад алдаа гарлаа.'); }
    finally { setBusy(false); }
  }
  async function emailAction(resend: boolean) {
    if (!token) return;
    setBusy(true);
    try {
      if (resend) applyDetail(await resendEmail({ data: { id, token } }));
      else await requestEmail({ data: { id, token } });
      toast.info(resend ? 'Имэйл дахин илгээх хүсэлт хүлээн авлаа.' : 'Анх бүртгүүлсэн имэйл хаягтаа ирсэн баталгаажуулах холбоосыг нээнэ үү.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Имэйл илгээх хүсэлт амжилтгүй боллоо.'); }
    finally { setBusy(false); }
  }
  async function copyResume() {
    if (!token) return;
    await navigator.clipboard.writeText(`${window.location.origin}/quick/${id}#key=${token}`);
    toast.success('Үргэлжлүүлэх холбоос хуулагдлаа. Үүнийг зөвхөн өөрөө хадгална уу.');
  }

  const categories = useMemo(() => {
    if (!definitions || !detail?.result) return [];
    return quickV2OrderedCategories(definitions.categories, detail.result.category_scores);
  }, [definitions, detail]);

  return <div className="quick-quiz-shell"><header className="quick-quiz-header"><Link to="/" aria-label="Нүүр хуудас"><Brand /></Link>{token && <Button variant="ghost" size="sm" onClick={() => void copyResume()}><Copy />Үргэлжлүүлэх холбоос</Button>}</header>
    {stage === 'loading' && <main className="quick-state" role="status"><LoaderCircle className="animate-spin" /><h1>Үнэлгээ уншиж байна…</h1></main>}
    {stage === 'missing' && <main className="quick-state"><LockKeyhole /><h1>Үргэлжлүүлэх холбоос шаардлагатай</h1><p>Хадгалсан үнэлгээгээ нээхийн тулд танд илгээгдсэн хувийн холбоосоо ашиглана уу. Шинэ үнэлгээ эхлүүлж болно.</p><QuickStartButton /></main>}
    {stage === 'phone' && token && <QuickPhoneGate id={id} token={token} onVerified={() => void load()} onBack={() => setStage('quiz')} />}
    {stage === 'quiz' && current && detail && <main className="quick-question-page"><div className="quick-quiz-progress"><div><span>БИЗНЕСИЙН ТҮРГЭН ҮНЭЛГЭЭ</span><strong>{step + 1} / 15</strong></div><Progress value={(step + 1) / 15 * 100} aria-label={`Асуулт ${step + 1} / 15`} /><p role="status">{saveState === 'saving' ? <><LoaderCircle className="animate-spin" />Хадгалж байна…</> : saveState === 'error' ? <><RotateCcw />Хадгалагдаагүй — хариултаа дахин сонгоно уу</> : <><Check />Хариулт автоматаар хадгалагдсан</>}</p></div><section className="quick-question-card"><span className="quick-question-label">Асуулт {String(step + 1).padStart(2, '0')}</span><h1>{current.question_mn}</h1><p>{current.explanation_mn}</p><div className="quick-answer-grid" role="radiogroup" aria-label={current.question_mn}>{current.criterion_code === 'Q01' ? quickV2BusinessTypes.map(([code, label], index) => <button type="button" role="radio" aria-checked={selectedOption === code} className={`quick-answer-card ${selectedOption === code ? 'selected' : ''}`} key={code} disabled={saveState === 'saving'} onClick={() => void selectAnswer(code)}><span>{String.fromCharCode(65 + index)}</span><strong>{label}</strong><i>{selectedOption === code && <Check />}</i></button>) : quickV2AnswerOptions(current.scoring_guidance).map(({ score: value, label }) => <button type="button" role="radio" aria-checked={selectedScore === value} className={`quick-answer-card ${selectedScore === value ? 'selected' : ''}`} key={label} disabled={saveState === 'saving'} onClick={() => void selectAnswer(value)}><span>{String.fromCharCode(65 + value)}</span><strong>{label}</strong><i>{selectedScore === value && <Check />}</i></button>)}</div></section><footer className="quick-quiz-controls"><Button variant="ghost" disabled={step === 0 || saveState === 'saving'} onClick={() => setStep(step - 1)}><ArrowLeft />Өмнөх</Button><span>{answered} / 15 хариулсан</span><Button className="quick-next" disabled={!currentAnswer || saveState === 'saving'} onClick={next}>{step === 14 ? (detail?.verified_phone ? 'Мэдээлэл оруулах' : 'Үргэлжлүүлэх') : 'Дараах'}<ArrowRight /></Button></footer></main>}
    {stage === 'contact' && detail && <main className="quick-contact-page"><button className="quick-back-link" onClick={() => setStage('quiz')}><ArrowLeft />15 дахь асуулт руу буцах</button><section className="quick-contact-heading"><span className="quick-kicker"><CheckCircle2 />Бүх хариулт бэлэн</span><h1>Тайлангаа хаана<br />хүлээн авах вэ?</h1><p>Таны хариултууд хадгалагдсан. Төлбөр баталгаажсаны дараа тайланг энэ холбоосоор үргэлж нээж болно.</p></section><form className="quick-contact-form" onSubmit={submitContact}><div className="field"><label htmlFor="quick-name">Овог, нэр *</label><input id="quick-name" autoComplete="name" required minLength={2} maxLength={120} value={customerName} onChange={(event) => setCustomerName(event.target.value)} /></div><div className="field"><label htmlFor="quick-business">Бизнес / байгууллагын нэр *</label><input id="quick-business" autoComplete="organization" required minLength={2} maxLength={160} value={businessName} onChange={(event) => setBusinessName(event.target.value)} /></div><div className="field"><label htmlFor="quick-email">Имэйл хаяг *</label><input id="quick-email" type="email" autoComplete="email" required readOnly={Boolean(detail.customer_email)} value={email} onChange={(event) => setEmail(event.target.value)} /></div><div className="field"><label htmlFor="quick-phone">Баталгаажсан утасны дугаар</label><input id="quick-phone" type="tel" readOnly value={phone} /></div><div className="field"><label htmlFor="quick-type">Бизнесийн төрөл</label><input id="quick-type" readOnly value={quickV2BusinessLabel(detail.business_type)} /></div><label className="quick-consent"><input type="checkbox" required checked={privacy} onChange={(event) => setPrivacy(event.target.checked)} /><span>Үнэлгээний хариултыг тайлан боловсруулах, нэр, имэйл, утасны дугаарыг CRM-д бүртгэн үйлчилгээ үзүүлэх зорилгоор хадгалахыг зөвшөөрч байна.</span></label><label className="quick-consent"><input type="checkbox" required checked={reportConsent} onChange={(event) => setReportConsent(event.target.checked)} /><span>Төлбөр баталгаажсаны дараа тайланг имэйлээр илгээхийг зөвшөөрч байна.</span></label><p className="quick-consent-legal">Эдгээр зөвшөөрлөөр та <Link to="/privacy">Нууцлалын бодлого</Link> болон <Link to="/terms">Үйлчилгээний нөхцөл</Link>-ийг зөвшөөрч байна.</p><Button size="lg" className="quick-next" disabled={busy || !privacy || !reportConsent}>{busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}Төлбөр рүү үргэлжлүүлэх</Button></form></main>}
    {stage === 'payment' && detail && <main className="quick-payment-page"><section className="quick-payment-card"><span className="quick-kicker"><CreditCard />QPay төлбөр</span><h1>Тайлангаа идэвхжүүлэх</h1><p>FOOD BIZ SCORE Quick Assessment Report</p><div className="quick-order-price"><strong>{detail.payment?.amount.toLocaleString('mn-MN') ?? '8,000'}₮</strong><span>Нэг удаагийн төлбөр</span></div>{!detail.payment?.payment_id ? <Button size="lg" className="quick-next" disabled={busy} onClick={() => void ensureInvoice()}>{busy ? <LoaderCircle className="animate-spin" /> : <CreditCard />}Төлбөрийн нэхэмжлэл үүсгэх</Button> : <>{detail.payment.provider === 'mock' ? <div className="quick-sandbox"><ShieldCheck /><div><strong>ТУРШИЛТЫН ТӨЛБӨРИЙН ОРЧИН</strong><p>QPay бодит мэрчант мэдээлэл холбогдоогүй тул энэ нь бодит QR эсвэл бодит төлбөр биш. Доорх товч зөвхөн туршилтын нэхэмжлэлийн төлвийг баталгаажуулж, тайлангийн урсгалыг шалгана.</p></div></div> : <div className="quick-qr">{qr ? <img src={qr} alt="QPay төлбөрийн QR" /> : <LoaderCircle className="animate-spin" />}<p>QPay болон дэмжигдсэн банкны апп ашиглан QR кодыг уншуулна уу. Төлбөрийн төлөв автоматаар шалгагдана.</p>{bankLinks.length > 0 && <div className="quick-bank-links">{bankLinks.map((bank) => <a key={bank.name + bank.link} href={bank.link} className="quick-bank-link">{bank.logo && <img src={bank.logo} alt="" width={28} height={28} loading="lazy" />}<span>{bank.name}</span></a>)}</div>}</div>}<div className="quick-payment-status"><span>Төлбөрийн төлөв</span><strong>{detail.payment_status}</strong></div>{detail.payment.provider === 'mock' ? <Button size="lg" className="quick-next" disabled={busy || detail.payment_status === 'PAID'} onClick={() => void checkPayment(true)}>{busy ? <LoaderCircle className="animate-spin" /> : <CheckCircle2 />}Sandbox: төлбөр баталгаажуулж, тайлан үүсгэх</Button> : <Button size="lg" className="quick-next" disabled={busy || detail.payment_status === 'PAID'} onClick={() => void checkPayment(false)}>{busy ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}Төлбөр шалгах</Button>}</>}{detail.payment_status === 'PAID' && <div className="quick-generating" role="status"><LoaderCircle className={detail.report?.status === 'failed' ? '' : 'animate-spin'} /><h2>{detail.report?.status === 'failed' ? 'Тайлан үүсгэхэд алдаа гарлаа' : 'Төлбөр баталгаажсан · Тайлан боловсруулж байна'}</h2><p>Таны хариулт ба оноо хадгалагдсан. Тайлан бэлэн болохоор энэ хуудсаас татна.</p>{detail.report?.status === 'failed' && <Button variant="outline" disabled={busy} onClick={() => void retryReport()}><RotateCcw />Дахин оролдох</Button>}</div>}<div className="quick-order-meta"><span>Үнэлгээний ID: {detail.id}</span><span>Захиалгын ID: {detail.payment?.order_id}</span></div></section></main>}
    {stage === 'result' && detail?.result && <main className="quick-result-page"><section className="quick-result-hero"><span className="quick-kicker"><CheckCircle2 />Төлбөр баталгаажсан · Таны үнэлгээ</span><h1>{detail.business_name}</h1><p>{quickV2BusinessLabel(detail.business_type)} · {quickV2Date(detail.completed_at)}</p><div className="quick-result-score"><strong>{detail.result.total_score}</strong><span>/ 100</span><p>{quickV2MaturityLabels[detail.result.maturity_level] ?? detail.result.maturity_level}</p></div><Button size="lg" className="quick-download" disabled={busy || reportStatus !== 'generated'} onClick={() => void downloadReport()}>{busy ? <LoaderCircle className="animate-spin" /> : <Download />}{reportStatus === 'generated' ? 'PDF тайлан татах' : (['failed', 'interrupted'].includes(reportStatus ?? '') ? 'PDF тайлан бэлэн биш' : 'PDF тайлан боловсруулж байна…')}</Button>{reportStatus !== 'generated' && <div role="status"><p>{['failed', 'interrupted'].includes(reportStatus ?? '') ? 'Тайлан боловсруулах явцад алдаа гарлаа. Таны төлбөр, үр дүн хадгалагдсан. Дахин оролдоно уу.' : 'Таны оноо бэлэн. Дэлгэрэнгүй PDF тайланг автоматаар бэлтгэж байна.'}</p>{['failed', 'interrupted'].includes(reportStatus ?? '') && <Button variant="outline" disabled={busy} onClick={() => void retryReport()}><RotateCcw />Дахин оролдох</Button>}</div>}<div className="mt-5 space-y-3" role="status">
      {reportStatus === 'generated' && <p>Таны тайлан амжилттай бэлэн боллоо.</p>}
      {reportConnectionError && <><p>Тайлангийн төлөвийг одоогоор шинэчилж чадсангүй.</p><Button variant="outline" disabled={busy} onClick={() => void load()}><RotateCcw />Төлөв шинэчлэх</Button></>}
      {!detail.customer_email ? <p>Таны бүртгэлд тайлан илгээх имэйл хаяг олдсонгүй. Имэйл хаягаа баталгаажуулж шинэчилнэ үү.</p>
        : !detail.email?.verified ? <><p>Тайлан илгээхийн өмнө анх бүртгүүлсэн имэйл хаягаа баталгаажуулна уу.</p><Button variant="outline" disabled={busy} onClick={() => void emailAction(false)}>Имэйл баталгаажуулах</Button></>
        : detail.email.status === 'SENT' ? <p>Тайлан таны бүртгүүлсэн имэйл хаяг руу илгээгдлээ.</p>
        : ['FAILED', 'RETRY_PENDING', 'SUPPRESSED', 'BOUNCED'].includes(detail.email.status) ? <p>Таны PDF тайлан бэлэн болсон боловч имэйл илгээхэд алдаа гарлаа. PDF-ээ эндээс татаж болно.</p>
        : reportStatus === 'generated' ? <p>Тайлангийн имэйл илгээлтийг хүлээж байна.</p> : null}
      {reportStatus === 'generated' && detail.email?.verified && !['SUPPRESSED', 'BOUNCED', 'SENDING'].includes(detail.email.status) && <Button variant="outline" disabled={busy || detail.email.resend_count >= 3} onClick={() => void emailAction(true)}><RotateCcw />Имэйл дахин илгээх</Button>}
    </div><small><LockKeyhole />Татах холбоос нэг минутын дотор хүчингүй болох тул дарсан даруйд татагдана. Хувийн холбоосоо бусадтай хуваалцаж болохгүй.</small></section><section className="quick-result-categories"><h2>Зургаан ангиллын үр дүн</h2>{categories.map((category) => <article key={category.id}><div><h3>{category.name_mn}</h3><strong>{category.percent}%</strong></div><Progress value={category.percent} /><p>{category.raw_score} / {category.max_score} хариултын оноо</p></article>)}</section><aside className="quick-ai-note"><FileText /><p>Ерөнхий ба ангиллын оноог тогтмол томьёогоор тооцсон. PDF доторх AI зөвлөмжүүд таны хариултад тулгуурласан ба нэмэлт мэдээлэл шаардлагатай зүйлсийг тусад нь тэмдэглэнэ.</p></aside></main>}
  </div>;
}
