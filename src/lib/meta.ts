export const SITE_URL = 'https://foodbizscore.com';
export const SITE_NAME = 'FOOD BIZ SCORE MONGOLIA';

type HeadOptions = {
  /** Public path for canonical and og:url, e.g. "/privacy". */
  path?: string;
  /** Use the title exactly as given instead of appending the brand suffix. */
  exactTitle?: boolean;
  noindex?: boolean;
  jsonLd?: Record<string, unknown>[];
};

export function pageHead(title: string, description: string, opts: HeadOptions = {}) {
  const fullTitle = opts.exactTitle ? title : `${title} | ${SITE_NAME}`;
  const url = opts.path ? `${SITE_URL}${opts.path}` : undefined;
  const meta: Record<string, string>[] = [
    { title: fullTitle },
    { name: 'description', content: description },
    { property: 'og:title', content: fullTitle },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:locale', content: 'mn_MN' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: fullTitle },
    { name: 'twitter:description', content: description },
  ];
  if (url) meta.push({ property: 'og:url', content: url });
  // Only public pages (with a path) or explicit noindex pages declare robots; private routes keep their own rules.
  if (opts.noindex || url) meta.push({ name: 'robots', content: opts.noindex ? 'noindex, follow' : 'index, follow' });
  return {
    meta,
    links: url ? [{ rel: 'canonical', href: url }] : [],
    scripts: (opts.jsonLd ?? []).map((d) => ({ type: 'application/ld+json', children: JSON.stringify(d) })),
  };
}
