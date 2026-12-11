// Share cards (og:image) for article pages: 1200×630 PNGs drawn at build time with the facts of the filing,
// in the site's own look. No photo, no company logo; the notice and the source are on every card.
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SITE, fmt, wonParts, dotDate } from './data.js';

const require = createRequire(import.meta.url);
const font = (w) => readFileSync(require.resolve(`pretendard/dist/public/static/Pretendard-${w}.otf`));
const FONTS = [
  { name: 'Pretendard', data: font('Regular'), weight: 400 },
  { name: 'Pretendard', data: font('SemiBold'), weight: 600 },
  { name: 'Pretendard', data: font('Bold'), weight: 700 },
  { name: 'Pretendard', data: font('Light'), weight: 300 },
];
const C = { paper: '#f4f5f7', ink: '#070b16', ink2: '#333b50', ink3: '#555e74', rule: '#cfd4dd', amber: '#e8b866', amberInk: '#7a4f0c' };
export const W = 1200, H = 630;

// a tiny element builder for satori (it takes React-shaped objects)
const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((x) => x != null && x !== false) } });

const nameSize = (name) => (name.length <= 6 ? 88 : name.length <= 10 ? 74 : name.length <= 14 ? 60 : 48);

function stat(label, value, unit) {
  return h('div', { flexDirection: 'column', flex: 1, minWidth: 0, borderTop: `3px solid ${C.ink}`, paddingTop: 16 },
    h('div', { fontSize: 26, fontWeight: 600, color: C.ink2 }, label),
    h('div', { alignItems: 'baseline', marginTop: 4 },
      h('span', { fontSize: value.length > 8 ? 60 : 72, fontWeight: 300, letterSpacing: -2 }, value),
      unit ? h('span', { fontSize: 32, fontWeight: 600, marginLeft: 6 }, unit) : null));
}

export function articleCard(a) {
  const c = a.company;
  const funds = a.funds?.total ? wonParts(a.funds.total) : null;
  const tree = h('div', { width: W, height: H, background: C.paper, color: C.ink, fontFamily: 'Pretendard', flexDirection: 'column',
    padding: '52px 64px 44px', boxSizing: 'border-box' },
    h('div', { justifyContent: 'space-between', alignItems: 'baseline', borderBottom: `2px solid ${C.ink}`, paddingBottom: 18 },
      h('div', { fontSize: 30, fontWeight: 700 }, SITE.name, h('span', { color: C.amber }, '.')),
      h('div', { fontSize: 26, fontWeight: 600, color: C.ink3 }, `${a.kind_label} · ${dotDate(a.date)} 공시`)),
    h('div', { flexDirection: 'column', marginTop: 34 },
      h('div', { fontSize: nameSize(c.name), fontWeight: 700, letterSpacing: -2, lineHeight: 1.1 }, c.name),
      h('div', { fontSize: 26, color: C.ink3, marginTop: 10 }, `${c.market} ${c.stock_code}${a.method ? ` · ${a.method}` : ''}`)),
    h('div', { gap: 48, marginTop: 'auto' },
      stat('새로 발행하는 주식', fmt(a.shares.new), '주'),
      stat('기존 주식 대비', String(a.shares.pct_of_before), '%'),
      funds ? stat('모으는 돈', String(funds.value), funds.unit) : null),
    h('div', { justifyContent: 'space-between', fontSize: 21, color: C.ink3, marginTop: 30 },
      h('span', {}, '투자 권유가 아닙니다 · 출처: 금융감독원 DART'),
      h('span', {}, 'thelightengine.kr')));
  return tree;
}

export async function png(tree) {
  const svg = await satori(tree, { width: W, height: H, fonts: FONTS });
  return new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();
}
