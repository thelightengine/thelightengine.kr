// The archive search index, built with the site: every article, every large filing event and every large move.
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
  // What stood out: the large moves and the sectors they bunched in, linked to the day's section.
  const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
  for (const day of archiveDays) {
    const mv = day.movers;
    if (!mv) continue;
    const u = `/d/${day.date}/#movers`;
    for (const k of [...mv.up, ...mv.down]) {
      const s = mv.stocks[k];
      rows.push({ t: 'm', d: day.date, c: s.name, s: k, k: s.change_pct > 0 ? '15% 넘게 오름' : '15% 넘게 내림',
                  h: `${pct(s.change_pct)}${s.limit ? (s.change_pct > 0 ? ' 상한가' : ' 하한가') : ''}`, u });
    }
    for (const g of mv.groups ?? []) {
      rows.push({ t: 'g', d: day.date, c: g.sector, s: '', k: '업종 움직임',
                  h: `${g.n}개 종목이 15% 넘게 ${g.dir === 'up' ? '오름' : '내림'}`, u });
    }
  }
  rows.sort((x, y) => y.d.localeCompare(x.d));
  return new Response(JSON.stringify({ rows }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
