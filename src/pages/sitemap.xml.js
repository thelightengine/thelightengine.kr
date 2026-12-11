// Every page for search engines: home, each article, the archive (days with an article), the policy pages.
import { articles, archiveDays, dayIndexed } from '../lib/data.js';
import { GUIDES } from '../lib/guides.js';
import { LEARN } from '../lib/learn.js';

export function GET({ site }) {
  const urls = [
    ['/', articles[0]?.date],
    ['/a/', articles[0]?.date],
    ...articles.map((a) => [`/a/${a.id}/`, a.date]),
    ['/archive/', archiveDays.at(-1)?.date],
    ...archiveDays.filter(dayIndexed).map((d) => [`/d/${d.date}/`, d.date]),
    ['/about/'], ['/guide/'], ...GUIDES.map((g) => [`/guide/${g.slug}/`]),
    ['/learn/'], ...LEARN.map((g) => [`/learn/${g.slug}/`]),
    ['/legal/terms/'], ['/legal/privacy/'],
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([p, d]) => `  <url><loc>${new URL(p, site)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
