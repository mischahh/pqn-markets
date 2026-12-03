// Public NFT metadata (Metaplex JSON standard) and artwork for minted PQN NFTs.
//   GET ?c=<slug>&n=<number>          -> metadata JSON
//   GET ?c=<slug>&n=<number>&img=1    -> SVG artwork for that item
import { createClient } from '../_shared/deps.ts';
import { artSvgDocument } from '../_shared/artSvg.js';

const SITE = 'https://www.pqn-market.xyz';
const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' };

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const slug = url.searchParams.get('c') ?? '';
  const n = Number(url.searchParams.get('n'));
  if (!/^[a-z0-9-]{3,48}$/.test(slug) || !Number.isInteger(n) || n < 1) return new Response('Not found', { status: 404, headers });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: c } = await db.from('pqn_collections').select('slug,name,symbol,description,creator_name,creator_wallet,supply,art_style,art_seed,art_palette,cover_url,content_root,pq_key_fingerprint')
    .eq('slug', slug).maybeSingle();
  if (!c || n > c.supply) return new Response('Not found', { status: 404, headers });
  const itemSeed = c.art_seed * 31 + n;

  if (url.searchParams.get('img')) {
    return new Response(artSvgDocument(c.art_style, itemSeed, c.art_palette, 1000), { headers: { ...headers, 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400, immutable' } });
  }
  const base = `${Deno.env.get('SUPABASE_URL')}/functions/v1/pqn-metadata`;
  const image = c.cover_url || `${base}?c=${slug}&n=${n}&img=1`;
  const type = !c.cover_url ? 'image/svg+xml' : c.cover_url.endsWith('.webp') ? 'image/webp' : c.cover_url.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
  const meta = {
    name: `${c.name} #${n}`,
    symbol: c.symbol,
    description: c.description || `${c.name} by ${c.creator_name}, launched on PQN Markets.`,
    image,
    external_url: `${SITE}/collections/${slug}`,
    attributes: [
      { trait_type: 'Collection', value: c.name },
      { trait_type: 'Edition', value: n },
      ...(c.content_root ? [{ trait_type: 'PQ Signed', value: 'ML-DSA-65' }] : []),
    ],
    properties: {
      files: [{ uri: image, type }],
      category: 'image',
      creators: [{ address: c.creator_wallet, share: 100 }],
      pqn: { content_root: c.content_root, key_fingerprint: c.pq_key_fingerprint },
    },
  };
  return new Response(JSON.stringify(meta), { headers: { ...headers, 'Content-Type': 'application/json' } });
});
