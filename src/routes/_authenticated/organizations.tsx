import {createFileRoute,Link} from '@tanstack/react-router';
import {useSuspenseQuery,useQueryClient} from '@tanstack/react-query';
import {useState,type FormEvent} from 'react';
import {toast} from 'sonner';
import {AppShell} from '@/components/app-shell';
import {Button} from '@/components/ui/button';
import {pageHead} from '@/lib/meta';
import {workspaceOptions} from '@/lib/workspace';
import {createOrganization} from '@/lib/workspace.functions';
import {businessTypes} from '@/lib/scoring';
import {navigationPermissions} from '@/lib/permissions';
type BT='restaurant'|'cafe'|'canteen'|'catering'|'production'|'institutional';
export const Route=createFileRoute('/_authenticated/organizations')({staticData:{sitemap:false},validateSearch:(s:Record<string,unknown>)=>({q:typeof s['q']==='string'?s['q']:undefined}),head:()=>pageHead('Байгууллагууд','FOOD BIZ SCORE MONGOLIA — Байгууллагууд.'),loader:({context})=>context.queryClient.ensureQueryData(workspaceOptions),component:Page});
function Page(){const {data}=useSuspenseQuery(workspaceOptions);const {q}=Route.useSearch();const qc=useQueryClient();
const [name,setName]=useState('');const [type,setType]=useState<BT>('restaurant');const [location,setLocation]=useState('');const [consent,setConsent]=useState(false);const [busy,setBusy]=useState(false);
const permissions=navigationPermissions(data.roles);
 const list=data.organizations.filter(o=>!q||o.name.toLowerCase().includes(q.toLowerCase()));
async function submit(e:FormEvent){e.preventDefault();setBusy(true);try{await createOrganization({data:{name,business_type:type,location,benchmark_consent:consent}});toast.success('Байгууллага бүртгэгдлээ.');setName('');setLocation('');await qc.invalidateQueries({queryKey:['workspace']})}catch(err){toast.error(err instanceof Error?err.message:'Алдаа гарлаа')}finally{setBusy(false)}}
return <AppShell title="Байгууллагууд"><div className="grid gap-5 lg:grid-cols-[1fr_340px]"><div className="panel"><h2 className="font-semibold mb-4">Байгууллагууд</h2>{list.length===0?<p className="text-sm text-muted-foreground">Бүртгэлтэй байгууллага алга.</p>:<ul className="divide-y">{list.map(o=>{const a=o.assessments?.[0];return <li key={o.id} className="py-3 flex items-center justify-between gap-3"><div><p className="font-medium">{o.name}</p><p className="text-xs text-muted-foreground">{businessTypes.find(b=>b[0]===o.business_type)?.[1]} · {o.location}</p></div><Button size="sm" asChild><Link to="/assessments" search={{org:o.id,id:a?.status==='draft'?a.id:undefined}}>{a?.status==='draft'?'Үргэлжлүүлэх':'Шинэ үнэлгээ'}</Link></Button></li>})}</ul>}</div>
{permissions.register&&<form className="panel space-y-3" onSubmit={submit}><h2 className="font-semibold">Шинэ байгууллага</h2><div className="field"><label htmlFor="n">Нэр</label><input id="n" required minLength={2} value={name} onChange={e=>setName(e.target.value)}/></div><div className="field"><label htmlFor="t">Төрөл</label><select id="t" value={type} onChange={e=>setType(e.target.value as BT)}>{businessTypes.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div><div className="field"><label htmlFor="l">Байршил</label><input id="l" value={location} onChange={e=>setLocation(e.target.value)}/></div><label className="flex gap-2 text-xs"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Нэргүйгээр жишиг харьцуулалтад оролцохыг зөвшөөрнө</label><Button className="w-full" disabled={busy}>{busy?'Түр хүлээнэ үү...':'Бүртгэх'}</Button></form>}</div></AppShell>}
