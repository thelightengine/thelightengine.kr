// Article data comes from scripts/fetch_filings.py. Nothing here invents a number:
// helpers only format what the filing says or label what we calculated.

const modules = import.meta.glob('../data/articles/*.json', { eager: true });
export const articles = Object.values(modules)
  .map((m) => m.default ?? m)
  .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));

const feedModule = import.meta.glob('../data/feed.json', { eager: true });
export const feed = Object.values(feedModule).map((m) => m.default ?? m)[0] ?? [];

export const SITE = {
  name: 'The Light Engine',
  instagram: 'https://www.instagram.com/the.lightengine/',
  notice: '투자 권유가 아닙니다. 공개 자료를 모아 보여 드리며, 판단과 책임은 이용자에게 있습니다.',
  // Contact address on the site's own domain. Set once Cloudflare Email Routing is live; until then pages point to Instagram DM.
  contact: 'contact@thelightengine.kr',
  // Effective date of the policy pages. Update when either page changes.
  policyDate: { iso: '2026-12-08', label: '2026년 12월 8일' },
  // AdSense, filled in after approval. Until then no ad code loads (AD_PREVIEW=1 at build shows placeholders).
  adsense: {
    client: null, // e.g. 'ca-pub-…'
    slots: { home_market: null, home_close: null, article_top: null, article_bottom: null },
  },
};

// Art per filing type (documentary stills, never the company). Types without their own image use the archive.
export const ART = {
  home: { src: '/art/home.jpg', alt: '해 질 녘 컨테이너 항구. 크레인과 쌓인 컨테이너 위로 불빛이 물에 비친다' },
  default: { src: '/art/article.jpg', alt: '금속 선반에 같은 모양의 서류 보관 상자가 끝없이 늘어선 기록 보관실' },
};

export const fmt = (n) => n.toLocaleString('ko-KR');

export function won(n) {
  if (n >= 1e12) return `${trim(n / 1e12)}조 원`;
  if (n >= 1e8) return `${trim(n / 1e8)}억 원`;
  if (n >= 1e4) return `${trim(n / 1e4)}만 원`;
  return `${fmt(n)}원`;
}
// Digits for a count-up figure: the number part and its unit, e.g. 20 + "억 원".
export function wonParts(n) {
  if (n >= 1e12) return { value: +trim(n / 1e12), unit: '조 원', decimals: dec(n / 1e12) };
  if (n >= 1e8) return { value: +trim(n / 1e8), unit: '억 원', decimals: dec(n / 1e8) };
  return { value: n, unit: '원', decimals: 0 };
}
const trim = (x) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString();
const dec = (x) => (x >= 100 || Math.round(x * 10) % 10 === 0 ? 0 : 1);

export const dotDate = (d) => d.replaceAll('-', '.');
export const longDate = (d) => {
  const [, m, day] = d.split('-').map(Number);
  return `${m}월 ${day}일`;
};

// Korean particle after a name: josa('서울전자통신', '이', '가') → '서울전자통신이'.
export function josa(word, withFinal, withoutFinal) {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  const hasFinal = code >= 0 && code <= 11171 ? code % 28 !== 0 : /[0-9LMNR]$/i.test(last);
  return word + (hasFinal ? withFinal : withoutFinal);
}

// Money in 억 원 with one decimal, sign kept: eok(-1038897255) → '−10.4억 원'.
export function eok(n) {
  if (n == null) return '–';
  const v = Math.abs(n) / 1e8;
  const s = v >= 100 ? fmt(Math.round(v)) : (Math.round(v * 10) / 10).toLocaleString('ko-KR');
  return `${n < 0 ? '−' : ''}${s}억 원`;
}
export const signed = (p) => (p == null ? '–' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toLocaleString('ko-KR')}%`);

// The 5-year past-filings study returns once the pipeline recomputes it from data.go.kr prices.
const studyModule = import.meta.glob('../data/study.json', { eager: true });
export const study = Object.values(studyModule).map((m) => m.default ?? m)[0] ?? null;

// The daily market recap is written by the kstock-data nightly job and served by its public API.
// The build reads it fresh; if the API cannot be reached, the saved snapshot keeps the build working.
export const API = 'https://kstock-api.thelightengine.workers.dev';
const marketModule = import.meta.glob('../data/market.json', { eager: true });
const marketSnapshot = Object.values(marketModule).map((m) => m.default ?? m)[0] ?? null;
async function loadMarket() {
  try {
    const r = await fetch(`${API}/v1/market`, { signal: AbortSignal.timeout(8000) });
    if (r.ok) return await r.json();
  } catch {}
  return marketSnapshot;
}
export const market = await loadMarket();
