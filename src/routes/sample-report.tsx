import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, FileText } from 'lucide-react';
import { Brand } from '@/components/app-shell';
import { QuickStartButton } from '@/components/quick-start-button';
import { pageHead } from '@/lib/meta';

export const Route = createFileRoute('/sample-report')({
  staticData: { sitemap: true },
  head: () => pageHead('Бизнесийн үнэлгээний жишиг тайлан | FOOD BIZ SCORE', 'Ресторан, хоол үйлдвэрлэлийн бизнесийн 12 хуудас Quick Score тайланд багтдаг дүгнэлт, зөвлөмж, 30 хоногийн төлөвлөгөөтэй танилцана уу.', { path: '/sample-report', exactTitle: true }),
  component: SampleReport,
});
const sections = ['Нүүр хуудас ба ерөнхий оноо', 'Танилцуулга: давуу ба сул тал', 'Зургаан ангиллын оноо', 'Санхүүгийн удирдлага', 'Хүнсний өртөг ба бараа материал', 'Үйл ажиллагаа ба хүнсний аюулгүй байдал', 'Хүний нөөц', 'Хэрэглэгчийн үйлчилгээ ба маркетинг', 'Бизнесийн удирдлага ба стратеги', 'Тэргүүлэх 5 сайжруулалт', '30 хоногийн үйлдлийн төлөвлөгөө', 'Эцсийн зөвлөмж ба аргачлал'];
function SampleReport() {
  return <div className="quick-public"><header className="quick-nav"><Link to="/"><Brand /></Link><nav><Link to="/">Нүүр хуудас</Link><Link to="/auth">Нэвтрэх</Link></nav></header><main className="quick-sample"><Link to="/" className="quick-back-link"><ArrowLeft size={16} />Нүүр рүү буцах</Link><div className="quick-sample-heading"><div><span className="quick-kicker"><FileText size={15} />Жишээ тайлангийн бүтэц</span><h1>Хариулт бүр<br /><em>шийдвэр болон</em> хөрвөнө.</h1></div><p>Таны хариулт, оноо, бизнесийн төрөлд тулгуурласан 12 хуудас Монгол хэл дээрх PDF тайлан. Энэ хуудас зөвхөн тайлангийн бүтцийг танилцуулж байгаа бөгөөд бодит хэрэглэгчийн үр дүн биш.</p></div><div className="quick-sample-grid">{sections.map((section, index) => <article key={section}><span>{String(index + 1).padStart(2, '0')}</span><CheckCircle2 /><h2>{section}</h2><p>{index === 9 ? 'Асуултын нотолгоо, бизнесийн нөлөө, зөвлөх үйлдэл, эрэмбэ ба хугацаа.' : index === 10 ? 'Долоо хоног бүрийн тодорхой үйлдэл ба хэмжих цэгүүд.' : 'Таны хариултад тулгуурласан дүгнэлт ба хэрэгжүүлэх зөвлөмжүүд.'}</p></article>)}</div><div className="quick-sample-cta"><div><h2>Өөрийн бизнесийн тайланг аваарай.</h2><p>15 асуулт · 3–5 минут · 8,000₮</p></div><QuickStartButton /></div></main></div>;
}
