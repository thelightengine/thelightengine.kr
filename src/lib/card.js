// Share cards (og:image): 1200×630 PNGs drawn at every build, in the site's own look. No photos or logos.
//   articleCard  an article: company, filing type, new shares, % of existing shares, money raised
//   dayCard      a day page: both indexes, the ±15% counts and the number of filings
//   pageCard     every other page: its title and one line (PAGES below); home's card is the site default
// The notice and the source are on every card.
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SITE, fmt, wonParts, dotDate, weekday } from './data.js';
import { GUIDES } from './guides.js';
import { LEARN } from './learn.js';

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

const top = (right) => h('div', { justifyContent: 'space-between', alignItems: 'baseline', borderBottom: `2px solid ${C.ink}`, paddingBottom: 18 },
  h('div', { fontSize: 30, fontWeight: 700 }, SITE.name, h('span', { color: C.amber }, '.')),
  h('div', { fontSize: 26, fontWeight: 600, color: C.ink3 }, right));
const foot = (source) => h('div', { justifyContent: 'space-between', fontSize: 21, color: C.ink3, marginTop: 30 },
  h('span', {}, `투자 권유가 아닙니다${source ? ` · 출처: ${source}` : ''}`), h('span', {}, 'thelightengine.kr'));
const frame = (...children) => h('div', { width: W, height: H, background: C.paper, color: C.ink, fontFamily: 'Pretendard',
  flexDirection: 'column', padding: '52px 64px 44px', boxSizing: 'border-box' }, ...children);
const pct = (v) => (v == null ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}`);
const md = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

export function dayCard(d) {
  const m = d.market?.markets || {};
  const stats = [
    m.KOSPI && stat('코스피', pct(m.KOSPI.change_pct), '%'),
    m.KOSDAQ && stat('코스닥', pct(m.KOSDAQ.change_pct), '%'),
    d.movers?.counts && stat('15% 넘게 오름 · 내림', `${d.movers.counts.up} · ${d.movers.counts.down}`, '개'),
    !d.movers?.counts && d.filings && stat('이 날 공시', fmt(d.filings.total), '건'),
  ].filter(Boolean);
  const line = [d.filings && `공시 ${fmt(d.filings.total)}건`, d.articles?.length && `정리한 공시 ${d.articles.length}건`]
    .filter(Boolean).join(' · ');
  return frame(
    top(`시장 기록 · ${dotDate(d.date)}(${weekday(d.date)})`),
    h('div', { flexDirection: 'column', marginTop: 34 },
      h('div', { fontSize: 88, fontWeight: 700, letterSpacing: -2, lineHeight: 1.1 }, `${md(d.date)} 장 마감`),
      line ? h('div', { fontSize: 26, color: C.ink3, marginTop: 10 }, line) : null),
    stats.length ? h('div', { gap: 48, marginTop: 'auto' }, ...stats) : h('div', { marginTop: 'auto' }),
    foot('공공데이터포털(금융위원회), 금융감독원 DART'));
}

// Pages without numbers of their own: key → kicker, title, one line. The key names /og/p/<key>.png.
export const PAGES = [
  { key: 'home', kicker: '매일 장 마감 정리', title: '눈에 띈 움직임과\n그 앞뒤의 공시·보도', line: '코스피·코스닥 등락, 15% 넘게 움직인 종목, 큰 공시를 매일 정리합니다' },
  { key: 'archive', kicker: '지난 기록', title: '거래일마다 남긴\n시장 기록', line: '날짜별 등락과 눈에 띈 움직임, 그날의 공시와 보도' },
  { key: 'articles', kicker: '정리한 공시', title: '큰 공시를\n숫자 그대로', line: '유상증자·전환사채 등 주식 수가 바뀌는 공시를 풀어 씁니다' },
  { key: 'about', kicker: '소개', title: 'The Light Engine', line: '공개 자료를 모아 보여 드립니다. 이유를 단정하지 않습니다' },
  { key: 'guide', kicker: '공시 유형', title: '큰 공시가\n무엇인지', line: '무엇이 바뀌는지와 원문에서 확인할 것' },
  { key: 'learn', kicker: '읽는 법', title: '공시와 숫자를\n읽는 법', line: '실제 공시와 시장 기록으로 설명합니다' },
  ...GUIDES.map((g) => ({ key: `guide-${g.slug}`, kicker: '공시 유형', title: `${g.name}\n공시 읽는 법`, line: g.short })),
  ...LEARN.map((g) => ({ key: `learn-${g.slug}`, kicker: '읽는 법', title: g.name, line: g.short })),
];

export function pageCard(p) {
  const lines = p.title.split('\n');
  const size = Math.max(...lines.map((l) => l.length)) > 14 ? 68 : 84;
  return frame(
    top(p.kicker),
    h('div', { flexDirection: 'column', marginTop: 40 },
      ...lines.map((l) => h('div', { fontSize: size, fontWeight: 700, letterSpacing: -2, lineHeight: 1.15 }, l))),
    h('div', { fontSize: 30, color: C.ink2, marginTop: 'auto', lineHeight: 1.4 }, p.line && p.line.length > 60 ? p.line.slice(0, 58) + '…' : p.line),
    foot(null));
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
