import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/admin')({head:()=>pageHead('Админ самбар','FOOD BIZ SCORE MONGOLIA — Админ самбар.'),component:Page});
function Page(){return <AppShell title="Админ самбар"><div className="panel empty-state"><h2>Админ самбар</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
