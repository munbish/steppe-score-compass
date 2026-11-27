import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/settings')({head:()=>pageHead('Тохиргоо','FOOD BIZ SCORE MONGOLIA — Тохиргоо.'),component:Page});
function Page(){return <AppShell title="Тохиргоо"><div className="panel empty-state"><h2>Тохиргоо</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
