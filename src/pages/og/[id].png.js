// /og/<article id>.png: the share card for each article page (see src/lib/card.js).
import { articles } from '../../lib/data.js';
import { articleCard, png } from '../../lib/card.js';

export function getStaticPaths() {
  return articles.map((a) => ({ params: { id: a.id }, props: { a } }));
}

export async function GET({ props }) {
  return new Response(await png(articleCard(props.a)), { headers: { 'content-type': 'image/png' } });
}
