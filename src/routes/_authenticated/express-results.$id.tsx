import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {AppShell} from '@/components/app-shell';
import {ExpressResultView} from '@/components/express-result';
import {ExpressError} from '@/components/express-error';
import {expressDetailOptions} from '@/lib/express.queries';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/express-results/$id')({staticData:{sitemap:false},
 head:()=>pageHead('FOOD BIZ SCORE EXPRESS үр дүн','Таны бизнесийн төлөвшлийн нийт оноо, найман ангиллын үнэлгээ болон сайжруулах чиглэлүүд.'),
 loader:({context,params})=>context.queryClient.ensureQueryData(expressDetailOptions(params.id)),component:Page,errorComponent:ExpressError,pendingComponent:()=> <p className="p-8 text-muted-foreground">Үр дүн уншиж байна…</p>,
});
function Page(){const {id}=Route.useParams();const {data}=useSuspenseQuery(expressDetailOptions(id));return <AppShell title="Express үр дүн"><ExpressResultView detail={data}/></AppShell>}