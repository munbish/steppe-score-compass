import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/report/$id')({head:()=>pageHead('Үнэлгээний тайлан','FOOD BIZ SCORE MONGOLIA — Үнэлгээний тайлан.'),component:Page});
function Page(){return <AppShell title="Үнэлгээний тайлан"><div className="panel empty-state"><h2>Үнэлгээний тайлан</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
