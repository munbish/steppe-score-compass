import {createFileRoute,Link} from '@tanstack/react-router';
import {queryOptions,useSuspenseQuery} from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {AppShell} from '@/components/app-shell';
import {Button} from '@/components/ui/button';
import {pageHead} from '@/lib/meta';
import {getConsultingAccess} from '@/lib/account.functions';
import { getCrmLeads } from '@/lib/crm.functions';
import { quickV2BusinessLabel, quickV2Date } from '@/lib/quick-v2';
const options=queryOptions({queryKey:['consulting-access'],queryFn:()=>getConsultingAccess()});
const leadOptions = (page: number) => queryOptions({ queryKey: ['crm-leads', page], queryFn: () => getCrmLeads({ data: { page } }) });
export const Route=createFileRoute('/_authenticated/crm')({
  staticData:{sitemap:false},
  validateSearch: (search: Record<string, unknown>): { page?: number } => typeof search['page'] === 'number' && search['page'] >= 0 ? { page: Math.floor(search['page']) } : {},
  loaderDeps: ({ search }) => ({ page: search.page ?? 0 }),
  head:()=>pageHead('Зөвлөх үйлчилгээ CRM','FOOD BIZ SCORE хэрэглэгчдийн холбоо барих мэдээлэл болон хуваарилсан байгууллагууд.'),
  loader:async ({context, deps})=>{ await Promise.all([context.queryClient.ensureQueryData(options), context.queryClient.ensureQueryData(leadOptions(deps.page))]); },
  component:Page
});
function Page(){
  const {data}=useSuspenseQuery(options);
  const page = Route.useSearch().page ?? 0;
  const { data: leads } = useSuspenseQuery(leadOptions(page));
  const navigate = Route.useNavigate();
  return <AppShell title="Зөвлөх үйлчилгээ CRM">
    <h1 className="text-xl font-semibold mb-5">Хэрэглэгчдийн холбоо барих мэдээлэл</h1>
    <div className="table-wrap"><table className="data-table"><thead><tr><th>Байгууллага</th><th>Нэр</th><th>Имэйл</th><th>Утас</th><th>Үнэлгээ</th><th>Огноо</th></tr></thead><tbody>{leads.rows.map(lead => <tr key={lead.id}><td><strong>{lead.company_name}</strong><br /><small>{lead.business_category ? quickV2BusinessLabel(lead.business_category) : '—'}</small></td><td>{lead.contact_person ?? '—'}</td><td>{lead.contact_email ? <a href={`mailto:${lead.contact_email}`}>{lead.contact_email}</a> : '—'}</td><td>{lead.contact_phone ? <a href={`tel:${lead.contact_phone}`}>{lead.contact_phone}</a> : '—'}</td><td>{lead.assessment_status === 'completed' ? 'Дууссан' : lead.assessment_status}</td><td>{quickV2Date(lead.created_at)}</td></tr>)}</tbody></table></div>
    {leads.rows.length === 0 && <p className="text-sm text-muted-foreground py-5">Хэрэглэгчийн мэдээлэл одоогоор алга.</p>}
    {leads.count > 25 && <div className="flex justify-end items-center gap-3 my-5"><Button variant="outline" size="icon" aria-label="Өмнөх хуудас" disabled={page === 0} onClick={() => void navigate({ search: { page: page - 1 } })}><ChevronLeft /></Button><span>{page + 1} / {Math.ceil(leads.count / 25)}</span><Button variant="outline" size="icon" aria-label="Дараах хуудас" disabled={(page + 1) * 25 >= leads.count} onClick={() => void navigate({ search: { page: page + 1 } })}><ChevronRight /></Button></div>}
    <h2 className="text-xl font-semibold mt-8 mb-5">Хуваарилсан байгууллагууд</h2>{data.length===0?<p className="text-sm text-muted-foreground">Хуваарилсан байгууллага алга.</p>:<ul className="divide-y">{data.map(o=><li key={o.id} className="py-4 flex justify-between items-center gap-3"><div><h3 className="font-semibold">{o.name}</h3><p className="text-xs text-muted-foreground">{o.location}</p></div><Button asChild size="sm"><Link to="/assessments" search={{org:o.id,id:undefined}}>Үнэлгээ</Link></Button></li>)}</ul>}
  </AppShell>;
}
