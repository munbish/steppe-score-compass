import {createFileRoute} from '@tanstack/react-router';
import {AppShell} from '@/components/app-shell';
import {pageHead} from '@/lib/meta';
export const Route=createFileRoute('/_authenticated/crm')({head:()=>pageHead('Зөвлөх үйлчилгээ CRM','FOOD BIZ SCORE MONGOLIA — Зөвлөх үйлчилгээ CRM.'),component:Page});
function Page(){return <AppShell title="Зөвлөх үйлчилгээ CRM"><div className="panel empty-state"><h2>Зөвлөх үйлчилгээ CRM</h2><p>Энэ хэсгийг дараагийн шатанд бүрэн хөгжүүлнэ.</p></div></AppShell>}
