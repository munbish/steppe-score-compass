import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {AppShell} from '@/components/app-shell';
import {ScoreDashboard} from '@/components/score-dashboard';
import {workspaceOptions} from '@/lib/workspace';
import {asFinancial} from '@/lib/workspace.functions';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/dashboard')({head:()=>pageHead('Хяналтын самбар','Таны бизнесийн үнэлгээний самбар.'),loader:({context})=>context.queryClient.ensureQueryData(workspaceOptions),component:Page});
function Page(){const {data}=useSuspenseQuery(workspaceOptions);const org=data.organizations[0];const a=org?.assessments?.[0];
return <AppShell title="Хяналтын самбар" staff={data.roles.some(r=>r!=='business_owner')} admin={data.roles.includes('super_admin')}>{org&&a?<ScoreDashboard answers={Object.fromEntries((a.assessment_answers??[]).map(x=>[x.criterion_id,x.score]))} financial={asFinancial(a.financial_records?.data)} company={org.name} type={org.business_type} location={org.location??''} assessmentId={a.id} period={a.period??''}/>:<div className="panel empty-state"><h2>Үнэлгээ хараахан алга</h2><p>Байгууллагаа бүртгэж эхний үнэлгээгээ эхлүүлнэ үү.</p></div>}</AppShell>}
