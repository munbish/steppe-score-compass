import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/benchmarks')({staticData:{sitemap:false},head:()=>pageHead('Жишиг харьцуулалт','FOOD BIZ SCORE MONGOLIA — Жишиг харьцуулалт.'),component:Page});
function Page(){return <AppShell title="Жишиг харьцуулалт"><div className="panel empty-state"><h2>Жишиг харьцуулалт</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
