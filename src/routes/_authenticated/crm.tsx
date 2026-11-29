import {createFileRoute,Link} from '@tanstack/react-router';
import {queryOptions,useSuspenseQuery} from '@tanstack/react-query';
import {AppShell} from '@/components/app-shell';
import {Button} from '@/components/ui/button';
import {pageHead} from '@/lib/meta';
import {getConsultingAccess} from '@/lib/account.functions';
const options=queryOptions({queryKey:['consulting-access'],queryFn:()=>getConsultingAccess()});
export const Route=createFileRoute('/_authenticated/crm')({staticData:{sitemap:false},head:()=>pageHead('Зөвлөх үйлчилгээ CRM','Танд хуваарилсан байгууллагуудын үнэлгээ.'),loader:({context})=>context.queryClient.ensureQueryData(options),component:Page});
function Page(){const {data}=useSuspenseQuery(options);return <AppShell title="Зөвлөх үйлчилгээ CRM"><h1 className="text-xl font-semibold mb-5">Хуваарилсан байгууллагууд</h1>{data.length===0?<p className="text-sm text-muted-foreground">Хуваарилсан байгууллага алга.</p>:<ul className="divide-y">{data.map(o=><li key={o.id} className="py-4 flex justify-between items-center gap-3"><div><h2 className="font-semibold">{o.name}</h2><p className="text-xs text-muted-foreground">{o.location}</p></div><Button asChild size="sm"><Link to="/assessments" search={{org:o.id,id:undefined}}>Үнэлгээ</Link></Button></li>)}</ul>}</AppShell>}
