import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/recommendations')({staticData:{sitemap:false},head:()=>pageHead('AI зөвлөх','FOOD BIZ SCORE MONGOLIA — AI зөвлөх.'),component:Page});
function Page(){return <AppShell title="AI зөвлөх"><div className="panel empty-state"><h2>AI зөвлөх</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
