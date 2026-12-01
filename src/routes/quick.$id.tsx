import { createFileRoute } from '@tanstack/react-router';
import { QuickV2Flow } from '@/components/quick-v2-flow';
import { pageHead } from '@/lib/meta';

export const Route = createFileRoute('/quick/$id')({
  staticData: { sitemap: false },
  head: () => ({ ...pageHead('Бизнесийн түргэн үнэлгээ', '15 асуултад хариулж, FOOD BIZ SCORE бизнесийн үнэлгээгээ хийлгэнэ.'), meta: [...pageHead('Бизнесийн түргэн үнэлгээ', '15 асуултад хариулж, FOOD BIZ SCORE бизнесийн үнэлгээгээ хийлгэнэ.').meta, { name: 'robots', content: 'noindex,nofollow' }] }),
  component: Page,
});
function Page() {
  const { id } = Route.useParams();
  return <QuickV2Flow id={id} />;
}
