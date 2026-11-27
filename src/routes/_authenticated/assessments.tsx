import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/assessments')({head:()=>pageHead('Бизнесийн үнэлгээ','FOOD BIZ SCORE MONGOLIA — Бизнесийн үнэлгээ.'),component:Page});
function Page(){return <AppShell title="Бизнесийн үнэлгээ"><div className="panel empty-state"><h2>Бизнесийн үнэлгээ</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
