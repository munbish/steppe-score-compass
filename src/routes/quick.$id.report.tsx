import { createFileRoute } from '@tanstack/react-router';
import { QuickV2Flow } from '@/components/quick-v2-flow';
import { pageHead } from '@/lib/meta';

const head = () => {
  const base = pageHead('Таны FOOD BIZ SCORE тайлан', 'Баталгаажсан төлбөрийн дараа бэлдэгдсэн хувийн FOOD BIZ SCORE тайлан.');
  return { ...base, meta: [...base.meta, { name: 'robots', content: 'noindex,nofollow' }] };
};
export const Route = createFileRoute('/quick/$id/report')({ staticData: { sitemap: false }, head, component: Page });
function Page() {
  const { id } = Route.useParams();
  return <QuickV2Flow id={id} reportOnly />;
}
