// /og/p/<key>.png: title cards for pages without numbers of their own (see PAGES in src/lib/card.js).
import { PAGES, pageCard, png } from '../../../lib/card.js';

export function getStaticPaths() {
  return PAGES.map((p) => ({ params: { key: p.key }, props: { p } }));
}

export async function GET({ props }) {
  return new Response(await png(pageCard(props.p)), { headers: { 'content-type': 'image/png' } });
}
