// /og/d/<date>.png: the share card for each day page (see src/lib/card.js).
import { archiveDays } from '../../../lib/data.js';
import { dayCard, png } from '../../../lib/card.js';

export function getStaticPaths() {
  return archiveDays.map((d) => ({ params: { date: d.date }, props: { d } }));
}

export async function GET({ props }) {
  return new Response(await png(dayCard(props.d)), { headers: { 'content-type': 'image/png' } });
}
