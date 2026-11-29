import {createFileRoute} from '@tanstack/react-router';
import {queryOptions,useSuspenseQuery} from '@tanstack/react-query';
import {AppShell} from '@/components/app-shell';
import {ScoreDashboard} from '@/components/score-dashboard';
import {getAssessment,asAnswers,asFinancial} from '@/lib/workspace.functions';
import {pageHead} from '@/lib/meta';
const options=(id:string)=>queryOptions({queryKey:['assessment',id],queryFn:()=>getAssessment({data:{id}})});
export const Route=createFileRoute('/_authenticated/report/$id')({staticData:{sitemap:false},head:()=>pageHead('Үнэлгээний тайлан','Байгууллагын хадгалсан үнэлгээ, санхүүгийн үзүүлэлт болон эрсдэл.'),loader:({context,params})=>context.queryClient.ensureQueryData(options(params.id)),component:Page});
function Page(){const {id}=Route.useParams();const {data:a}=useSuspenseQuery(options(id));return <AppShell title="Үнэлгээний тайлан"><ScoreDashboard answers={asAnswers(a.assessment_answers)} financial={asFinancial(a.financial_records?.data)} company={a.organizations.name} type={a.organizations.business_type} location={a.organizations.location??''} assessmentId={a.id} period={a.period??''}/></AppShell>}
