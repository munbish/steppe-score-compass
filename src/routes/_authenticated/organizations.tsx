import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/organizations')({validateSearch:(s:Record<string,unknown>)=>({q:typeof s['q']==='string'?s['q']:undefined}),head:()=>pageHead('Байгууллагууд','FOOD BIZ SCORE MONGOLIA — Байгууллагууд.'),component:Page});
function Page(){return <AppShell title="Байгууллагууд"><div className="panel empty-state"><h2>Байгууллагууд</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
