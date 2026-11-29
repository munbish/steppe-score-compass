import {createFileRoute,Link} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {AppShell} from '@/components/app-shell';
import {Button} from '@/components/ui/button';
import {workspaceOptions} from '@/lib/workspace';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/reports')({staticData:{sitemap:false},head:()=>pageHead('Тайлангууд','Байгууллагуудын хадгалсан үнэлгээний тайлангууд.'),loader:({context})=>context.queryClient.ensureQueryData(workspaceOptions),component:Page});
function Page(){const {data}=useSuspenseQuery(workspaceOptions);const rows=data.organizations.flatMap(o=>o.assessments.map(a=>({a,o})));return <AppShell title="Тайлангууд"><h1 className="text-xl font-semibold mb-5">Үнэлгээний тайлангууд</h1>{rows.length===0?<p className="text-sm text-muted-foreground">Хадгалсан үнэлгээ алга.</p>:<ul className="divide-y">{rows.map(({a,o})=><li key={a.id} className="py-4 flex flex-wrap justify-between items-center gap-3"><div><h2 className="font-semibold">{o.name}</h2><p className="text-xs text-muted-foreground">{a.period} · V{a.scoring_version} · {a.status==='completed'?'Дууссан':'Ноорог'}</p></div><Button variant="outline" asChild><Link to="/report/$id" params={{id:a.id}}>Тайлан харах</Link></Button></li>)}</ul>}</AppShell>}
