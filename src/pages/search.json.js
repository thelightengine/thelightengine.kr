// The archive search index, built with the site: every article and every large filing event in the archive.
// Small rows only (what the result list shows); the archive page fetches it when someone starts typing.
import { articles, archiveDays } from '../lib/data.js';

export function GET() {
  const rows = [];
  for (const a of articles) {
    rows.push({ t: 'a', d: a.date, c: a.company.name, s: a.company.stock_code, k: a.kind_label, h: a.headline,
                u: `/a/${a.id}/` });
  }
  for (const day of archiveDays) {
    for (const e of day.filings?.events ?? []) {
      rows.push({ t: 'e', d: day.date, c: e.company, s: e.stock_code, k: e.type, h: e.title, u: `/d/${day.date}/` });
    }
  }
  rows.sort((x, y) => y.d.localeCompare(x.d));
  return new Response(JSON.stringify({ rows }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
