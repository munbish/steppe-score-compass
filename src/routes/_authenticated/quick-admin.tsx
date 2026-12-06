import { useState, type FormEvent } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { queryOptions, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { BarChart3, CheckCircle2, ChevronLeft, ChevronRight, Download, FileText, LoaderCircle, MailWarning, RefreshCw, Search, Settings2, X } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import { downloadQuickV2AdminReport, getQuickV2Admin, getQuickV2AdminDetail, retryQuickV2AdminReport, retryQuickV2AdminEmail, updateQuickV2Settings } from '@/lib/quick-admin.functions';
import { pageHead } from '@/lib/meta';
import { quickV2BusinessLabel, quickV2Date } from '@/lib/quick-v2';

const adminOptions = (search: string, page: number) => queryOptions({ queryKey: ['quick-v2-admin', search, page], queryFn: () => getQuickV2Admin({ data: { search, page } }) });
export const Route = createFileRoute('/_authenticated/quick-admin')({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>) => ({ q: typeof search['q'] === 'string' ? search['q'] : '', page: typeof search['page'] === 'number' && search['page'] >= 0 ? Math.floor(search['page']) : 0 }),
  loaderDeps: ({ search }) => ({ q: search.q, page: search.page }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(adminOptions(deps.q, deps.page)),
  head: () => pageHead('Quick Score удирдлага', '15 асуулттай үнэлгээний хариулт, оноо, төлбөр, тайлан ба тохиргоог Супер Админ удирдана.'),
  component: Page,
});
type Detail = Awaited<ReturnType<typeof getQuickV2AdminDetail>>;
type Weights = { financial_management: number; food_cost_inventory: number; operations_safety: number; human_resources: number; customer_marketing: number; strategy: number };
const weightLabels: Record<keyof Weights, string> = { financial_management: 'Санхүү', food_cost_inventory: 'Хүнсний өртөг ба бараа', operations_safety: 'Үйл ажиллагаа ба аюулгүй байдал', human_resources: 'Хүний нөөц', customer_marketing: 'Хэрэглэгч ба маркетинг', strategy: 'Стратеги' };
function Page() {
  const { q, page } = Route.useSearch();
  const { data } = useSuspenseQuery(adminOptions(q, page));
  const navigate = useNavigate({ from: '/quick-admin' });
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(q);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(data.settings.price);
  const [weights, setWeights] = useState<Weights>(data.settings.category_weights as Weights);
  const fetchDetail = useServerFn(getQuickV2AdminDetail);
  const saveSettings = useServerFn(updateQuickV2Settings);
  const retry = useServerFn(retryQuickV2AdminReport);
  const download = useServerFn(downloadQuickV2AdminReport);
  const retryEmail = useServerFn(retryQuickV2AdminEmail);
  function submitSearch(event: FormEvent) { event.preventDefault(); void navigate({ search: { q: search, page: 0 } }); }
  async function openDetail(id: string) { setBusy(true); try { setDetail(await fetchDetail({ data: { id } })); } catch (error) { toast.error(error instanceof Error ? error.message : 'Дэлгэрэнгүй мэдээлэл уншигдсангүй.'); } finally { setBusy(false); } }
  async function save() {
    setBusy(true);
    try { await saveSettings({ data: { price, category_weights: weights } }); await queryClient.invalidateQueries({ queryKey: ['quick-v2-admin'] }); toast.success('Шинэ үнэлгээний үнэ ба жингийн тохиргоо хадгалагдлаа. Өмнөх үр дүн өөрчлөгдөхгүй.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Тохиргоо хадгалагдсангүй.'); }
    finally { setBusy(false); }
  }
  async function retryReport() {
    if (!detail) return;
    setBusy(true);
    try { await retry({ data: { id: detail.assessment.id } }); await openDetail(detail.assessment.id); toast.info('Тайлан боловсруулах хүсэлт хүлээн авлаа.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Тайлан дахин үүсгэсэнгүй.'); }
    finally { setBusy(false); }
  }
  async function downloadReport() {
    if (!detail) return;
    setBusy(true);
    try { const result = await download({ data: { id: detail.assessment.id } }); const link = document.createElement('a'); link.href = result.url; link.target = '_blank'; link.rel = 'noopener'; link.click(); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Тайлан татсангүй.'); }
    finally { setBusy(false); }
  }
  async function resendReportEmail() {
    if (!detail) return;
    setBusy(true);
    try { await retryEmail({ data: { id: detail.assessment.id } }); await openDetail(detail.assessment.id); toast.info('Имэйл дахин илгээх хүсэлт хүлээн авлаа.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Имэйл дахин илгээсэнгүй.'); }
    finally { setBusy(false); }
  }
  const delivery = detail?.assessment.quick_report_records[0];
  const metrics = data.metrics;
  return <AppShell title="Quick Score удирдлага"><div className="page-heading"><div><p className="express-eyebrow">QUICK SCORE 2.0</p><h1>15 асуулттай үнэлгээний удирдлага</h1><p>Хариулт, оноо, төлбөр, тайлан ба шинэ үнэлгээний тохиргоо.</p></div><Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ['quick-v2-admin'] })}><RefreshCw />Шинэчлэх</Button></div>
    <section className="metrics-grid"><article className="metric-card featured"><div className="metric-title">Нийт үнэлгээ<BarChart3 /></div><div className="metric-value">{metrics.total}</div><p className="metric-foot">Дууссан: {metrics.completed} · Дуусах хувь: {metrics.completion_rate}%</p></article><article className="metric-card"><div className="metric-title">Төлбөр баталгаажсан<CheckCircle2 /></div><div className="metric-value">{metrics.paid}</div><p className="metric-foot">Хүлээгдэж буй: {metrics.pending_payments}</p></article><article className="metric-card"><div className="metric-title">Бэлэн тайлан<FileText /></div><div className="metric-value">{metrics.reports_generated}</div><p className="metric-foot">Дундаж оноо: {metrics.average_score} / 100</p></article><article className="metric-card"><div className="metric-title">Баталгаажсан орлого<BarChart3 /></div><div className="metric-value">{metrics.revenue.toLocaleString('mn-MN')}<small>MNT</small></div><p className="metric-foot">Зөвхөн PAID захиалга</p></article></section>
    <aside className="express-report-notice"><MailWarning /><p>SENT нь имэйл үйлчилгээ илгээлтийг хүлээн авсныг илэрхийлнэ. Имэйлийн хаяг баталгаажаагүй бол PDF таталт хэвийн боловч имэйл илгээхгүй.</p></aside>
    <section className="panel"><div className="panel-header"><div><h2>Үнэлгээний хүснэгт</h2><p className="panel-subtitle">Нийт {data.count} · Хуудас бүр 25</p></div><form className="topbar-search" onSubmit={submitSearch}><Search /><input aria-label="ID, байгууллага, имэйлээр хайх" placeholder="ID, байгууллага, имэйл..." value={search} onChange={(event) => setSearch(event.target.value)} /></form></div><div className="panel-body table-wrap"><table className="data-table"><thead><tr><th>Байгууллага</th><th>Имэйл</th><th>Төлөв</th><th>Төлбөр</th><th>Оноо</th><th>Тайлан</th><th>Имэйл илгээлт</th><th>Огноо</th><th></th></tr></thead><tbody>{data.rows.map((assessment) => <tr key={assessment.id}><td><span className="company">{assessment.business_name}</span><br /><small>{quickV2BusinessLabel(assessment.business_type)}</small></td><td>{assessment.customer_email ?? '—'}</td><td>{assessment.status}</td><td><span className={`tag ${assessment.payment_status === 'PAID' ? '' : 'warning'}`}>{assessment.payment_status}</span></td><td>{assessment.quick_score_results[0]?.total_score ?? '—'}</td><td>{assessment.quick_report_records[0]?.report_status ?? '—'}</td><td>{assessment.quick_report_records[0]?.email_status ?? 'NOT_QUEUED'}</td><td>{quickV2Date(assessment.completed_at ?? assessment.created_at)}</td><td><Button size="sm" variant="outline" disabled={busy} onClick={() => void openDetail(assessment.id)}>Дэлгэрэнгүй</Button></td></tr>)}</tbody></table>{data.rows.length === 0 && <div className="empty-state"><Search /><h2>Үнэлгээ олдсонгүй</h2></div>}</div>{data.count > 25 && <div className="panel-body flex justify-end items-center gap-3"><Button variant="outline" size="icon" aria-label="Өмнөх хуудас" disabled={page === 0} onClick={() => void navigate({ search: { q, page: page - 1 } })}><ChevronLeft /></Button><span className="text-xs">{page + 1} / {Math.ceil(data.count / 25)}</span><Button variant="outline" size="icon" aria-label="Дараах хуудас" disabled={(page + 1) * 25 >= data.count} onClick={() => void navigate({ search: { q, page: page + 1 } })}><ChevronRight /></Button></div>}</section>
    <section className="panel section-gap mt-6"><div className="panel-header"><div><h2><Settings2 className="inline mr-2" size={17} />Үнэ ба жингийн тохиргоо</h2><p className="panel-subtitle">Шинэ үнэлгээнд хэрэглэгдэнэ. Дууссан үнэлгээний оноо өөрчлөгдөхгүй.</p></div></div><div className="panel-body"><div className="field mb-5 max-w-xs"><label htmlFor="quick-price">Тайлангийн үнэ (MNT)</label><input id="quick-price" type="number" min={1000} max={1000000} value={price} onChange={(event) => setPrice(Number(event.target.value))} /></div><div className="form-grid">{(Object.keys(weightLabels) as Array<keyof Weights>).map((key) => <div className="field" key={key}><label htmlFor={`weight-${key}`}>{weightLabels[key]} (%)</label><input id={`weight-${key}`} type="number" min={0} max={100} step={0.000001} value={weights[key]} onChange={(event) => setWeights({ ...weights, [key]: Number(event.target.value) })} /></div>)}</div><div className="flex flex-wrap items-center gap-4 mt-5"><Button disabled={busy} onClick={() => void save()}>Тохиргоо хадгалах</Button><span className="text-sm text-muted-foreground">Нийт жин: {Object.values(weights).reduce((sum, value) => sum + value, 0).toFixed(6)}%</span></div></div></section>
    {detail && <section className="panel mt-6"><div className="panel-header"><div><h2>{detail.assessment.business_name}</h2><p className="panel-subtitle">{detail.assessment.id}</p></div><Button size="icon" variant="ghost" aria-label="Дэлгэрэнгүй хаах" onClick={() => setDetail(null)}><X /></Button></div><div className="panel-body"><dl className="express-review-counts"><div><dt>Хэрэглэгч</dt><dd className="text-base">{detail.assessment.customer_name}</dd></div><div><dt>Имэйл</dt><dd className="text-base break-all">{detail.assessment.customer_email}</dd></div><div><dt>Оноо</dt><dd>{detail.result?.total_score ?? '—'}</dd></div></dl><div className="flex flex-wrap gap-3 my-5"><Button variant="outline" disabled={busy || !detail.result} onClick={() => void downloadReport()}><Download />PDF татах</Button><Button variant="outline" disabled={busy || detail.assessment.payment_status !== 'PAID'} onClick={() => void retryReport()}>{busy ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}Тайлан дахин үүсгэх</Button></div><dl className="form-grid mb-5">
      <div><dt>PDF төлөв / огноо</dt><dd>{delivery?.report_status ?? '—'} · {quickV2Date(delivery?.generated_at ?? null)}</dd></div>
      <div><dt>Имэйл төлөв / огноо</dt><dd>{delivery?.email_status ?? 'NOT_QUEUED'} · {quickV2Date(delivery?.email_sent_at ?? null)}</dd></div>
      <div><dt>Илгээлтийн оролдлого</dt><dd>{delivery?.email_attempts ?? 0}</dd></div>
      <div><dt>Сүүлийн алдаа</dt><dd>{delivery?.email_last_error ?? delivery?.last_error ?? '—'}</dd></div>
    </dl><Button variant="outline" disabled={busy || !detail.assessment.report_email_verified_at || delivery?.report_status !== 'generated'} onClick={() => void resendReportEmail()}><RefreshCw />Имэйл дахин илгээх</Button><h3 className="font-semibold mb-3 mt-5">Хариултууд</h3><ul className="divide-y">{[...detail.answers].sort((a, b) => (a.quick_scoring_criteria.display_order - b.quick_scoring_criteria.display_order)).map((answer) => <li key={answer.quick_scoring_criteria.criterion_code} className="py-3"><strong className="text-xs">{answer.quick_scoring_criteria.criterion_code} · {answer.quick_scoring_criteria.question_mn}</strong><p className="text-sm text-muted-foreground mt-1">{answer.quick_scoring_criteria.criterion_code === 'Q01' ? quickV2BusinessLabel(answer.answer_option ?? detail.assessment.business_type) : answer.answer_score}</p></li>)}</ul></div></section>}
  </AppShell>;
}
