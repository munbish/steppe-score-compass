import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, BarChart3, Check, CheckCircle2, Clock3, FileText, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { Brand } from '@/components/app-shell';
import { QuickStartButton } from '@/components/quick-start-button';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/meta';

export const Route = createFileRoute('/')({
  staticData: { sitemap: true },
  head: () => pageHead('FOOD BIZ SCORE | Ресторан, хоол үйлдвэрлэлийн бизнесийн үнэлгээ', 'Ресторан, кафе, хоол үйлдвэрлэлийн бизнесийнхээ санхүү, үйл ажиллагаа, хүнсний өртөг, үйлчилгээг 15 асуултаар үнэлж, сайжруулах боломжоо тодорхойлоорой.', { path: '/', exactTitle: true, jsonLd: [{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'FOOD BIZ SCORE Quick Score', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'mn', url: 'https://foodbizscore.com/', description: 'Ресторан, хоол үйлдвэрлэлийн бизнесийн 15 асуулттай түргэн үнэлгээ ба дэлгэрэнгүй PDF тайлан.', offers: { '@type': 'Offer', price: '8000', priceCurrency: 'MNT' } }] }),
  component: Home,
});

const dimensions = ['Санхүүгийн удирдлага', 'Хүнсний өртөг ба нөөц', 'Үйл ажиллагаа ба хүнсний аюулгүй байдал', 'Хүний нөөц', 'Хэрэглэгчийн үйлчилгээ ба маркетинг', 'Бизнесийн удирдлага ба стратеги'];
function Home() {
  return <div className="quick-public">
    <header className="quick-nav"><Link to="/" aria-label="FOOD BIZ SCORE нүүр"><Brand /></Link><nav><Link to="/sample-report">Жишээ тайлан</Link></nav></header>
    <main>
      <section className="quick-hero">
        <div className="quick-hero-copy"><span className="quick-kicker"><Sparkles size={15} />Бизнесийн түргэн үнэлгээ</span><h1>Танай хоолны бизнес<br /><em>хэр эрүүл</em> байна вэ?</h1><p className="quick-lead">15 асуултад хариулж, бизнесийнхээ санхүү, үйл ажиллагаа, хүнсний өртөг, үйлчилгээний өнөөгийн нөхцөл байдлыг үнэлээрэй.</p><p className="quick-secondary">Таны бизнесийн давуу тал, эрсдэл, сайжруулах боломжийг тодорхойлсон дэлгэрэнгүй тайланг имэйлээр аваарай.</p><div className="quick-hero-actions"><QuickStartButton /><Button asChild size="lg" variant="outline" className="quick-secondary-cta"><Link to="/sample-report">Жишээ тайлан үзэх<ArrowRight /></Link></Button></div><div className="quick-price"><strong>8,000₮</strong><span>Нэг удаагийн төлбөр · Дэлгэрэнгүй PDF тайлан</span></div></div>
        <div className="quick-hero-panel" aria-label="Үнэлгээнд багтсан зургаан ангилал"><div className="quick-panel-top"><span>FOOD BIZ SCORE</span><span className="quick-live-dot">15 асуулт</span></div><div className="quick-score-placeholder"><span>Таны бизнесийн оноо</span><strong>—<small> / 100</small></strong><p>Хариултаас тодорхойлогдоно</p></div><div className="quick-dimension-list">{dimensions.map((item, index) => <div key={item}><span>{String(index + 1).padStart(2, '0')}</span><p>{item}</p><Check size={15} /></div>)}</div><div className="quick-panel-foot"><BarChart3 size={16} />6 ангилал · Хувь хүнд тохирсон зөвлөмж</div></div>
      </section>
      <section className="quick-benefits"><article><Clock3 /><strong>3–5 минут</strong><p>15 энгийн асуулт, бүртгэл шаардагдахгүй.</p></article><article><BarChart3 /><strong>100 оноон үнэлгээ</strong><p>Ерөнхий оноо ба 6 ангиллын нарийвчилсан дүгнэлт.</p></article><article><FileText /><strong>12 хуудас тайлан</strong><p>Давуу тал, эрсдэл, 5 зөвлөмж, 30 хоногийн төлөвлөгөө.</p></article></section>
      <section className="quick-how"><div><span className="quick-kicker">Энгийн, тодорхой, үйлдэлд хөрвөх</span><h2>Асуултаас төлөвлөгөө хүртэл.</h2></div><ol><li><span>01</span><div><h3>Асуултад хариулна</h3><p>Бизнесийн төрлөө сонгож, одоогийн хэрэгжилтээ 14 шалгуураар үнэлнэ.</p></div></li><li><span>02</span><div><h3>Төлбөрөө баталгаажуулна</h3><p>QPay-ийн баталгаажсан төлбөрийн дараа тайлан бэлдэгдэнэ.</p></div></li><li><span>03</span><div><h3>Тайлангаа хүлээн авна</h3><p>AI таны хариултад тулгуурлан зөвлөмж боловсруулж, хувийн татах холбоосоор хүргэнэ.</p></div></li></ol></section>
      <section className="quick-trust"><span><ShieldCheck />Нотолгоонд суурилсан үнэлгээ</span><span><CheckCircle2 />Хоолны бизнесийн мэргэжлийн аргачлал</span><span><LockKeyhole />Нууцлал хамгаалсан мэдээлэл</span><span><Check />QPay аюулгүй төлбөр</span></section>
      <section className="quick-bottom-cta"><p className="quick-kicker">Таны дараагийн алхам</p><h2>Бизнесийнхээ одоогийн байдлыг<br />5 минутын дотор мэдээрэй.</h2><QuickStartButton /></section>
    </main>
    <footer className="quick-footer"><Brand /><p>© 2026 FOOD BIZ SCORE MONGOLIA</p><nav className="quick-legal-links"><Link to="/privacy">Нууцлалын бодлого</Link><Link to="/terms">Үйлчилгээний нөхцөл</Link></nav></footer>
  </div>;
}
