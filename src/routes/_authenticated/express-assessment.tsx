import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {AppShell} from '@/components/app-shell';
import {ExpressAssessmentForm} from '@/components/express-assessment';
import {ExpressError} from '@/components/express-error';
import {expressAccessOptions,expressDetailOptions} from '@/lib/express.queries';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/express-assessment')({staticData:{sitemap:false},
 validateSearch:(s:Record<string,unknown>)=>({id:typeof s['id']==='string'?s['id']:undefined}),
 head:()=>pageHead('FOOD BIZ SCORE EXPRESS үнэлгээ','30 нийтлэг шалгуур, 8 ангиллаар бизнесийн төлөвшлийг үнэлж, нооргоо хадгалан үргэлжлүүлнэ.'),
 loaderDeps:({search})=>({id:search.id}),
 loader:async({context,deps})=>{await Promise.all([context.queryClient.ensureQueryData(expressAccessOptions),context.queryClient.ensureQueryData(expressDetailOptions(deps.id))])},
 component:Page,errorComponent:ExpressError,pendingComponent:()=> <p className="p-8 text-muted-foreground">Үнэлгээ уншиж байна…</p>,
});
function Page(){const {id}=Route.useSearch();const {data}=useSuspenseQuery(expressDetailOptions(id));return <AppShell title="Express үнэлгээ"><ExpressAssessmentForm detail={data}/></AppShell>}