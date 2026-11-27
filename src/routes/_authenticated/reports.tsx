import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/reports')({head:()=>pageHead('Тайлангууд','FOOD BIZ SCORE MONGOLIA — Тайлангууд.'),component:Page});
function Page(){return <AppShell title="Тайлангууд"><div className="panel empty-state"><h2>Тайлангууд</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
