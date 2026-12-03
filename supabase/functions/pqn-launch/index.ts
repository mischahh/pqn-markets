// Accepts a new collection only if its ML-DSA-65 signature over the commitment
// and the Ed25519 wallet binding both verify. New launches are listed immediately (Devnet preview).
import { createClient, ml_dsa65, ed25519, sha256, bytesToHex, utf8ToBytes, base58, base64, cors, json } from '../_shared/deps.ts';
import { canonicalize, buildCommitment, COMMIT_PREFIX, bindingMessage } from '../_shared/commitment.js';

const STYLES = ['rings', 'grid', 'stripes', 'blocks', 'arcs'];
const isUrl = (v: unknown) => v == null || v === '' || (typeof v === 'string' && /^https:\/\/[^\s]+$/.test(v) && v.length < 300);
const isAddr = (v: unknown) => { try { return typeof v === 'string' && base58.decode(v).length === 32; } catch { return false; } };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON body' }, 400); }
  const c = body?.collection ?? {};
  const errors: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug ?? '') || c.slug.length < 3 || c.slug.length > 48) errors.push('slug');
  if (typeof c.name !== 'string' || c.name.trim().length < 2 || c.name.length > 60) errors.push('name');
  if (!/^[A-Z0-9]{2,10}$/.test(c.symbol ?? '')) errors.push('symbol');
  if (typeof c.description !== 'string' || c.description.length > 1200) errors.push('description');
  if (typeof c.creator_name !== 'string' || c.creator_name.trim().length < 2 || c.creator_name.length > 60) errors.push('creator_name');
  if (!isAddr(c.creator_wallet)) errors.push('creator_wallet');
  if (c.treasury_wallet && !isAddr(c.treasury_wallet)) errors.push('treasury_wallet');
  if (![c.website_url, c.x_url, c.discord_url, c.metadata_uri].every(isUrl)) errors.push('links');
  if (!STYLES.includes(c.art_style) || !Number.isInteger(c.art_seed)) errors.push('art');
  if (!Array.isArray(c.art_palette) || c.art_palette.length < 3 || c.art_palette.length > 6 || !c.art_palette.every((x: string) => /^#[0-9A-Fa-f]{6}$/.test(x))) errors.push('art_palette');
  if (c.cover_url && !String(c.cover_url).startsWith(Deno.env.get('SUPABASE_URL') + '/storage/v1/object/public/pqn-covers/uploads/')) errors.push('cover_url');
  if (c.cover_url && !/^[0-9a-f]{64}$/.test(c.cover_sha256 ?? '')) errors.push('cover_sha256');
  if (!Array.isArray(c.traits) || c.traits.length > 20) errors.push('traits');
  const price = Number(c.mint_price_sol);
  if (!(price >= 0 && price <= 1000)) errors.push('mint_price_sol');
  if (!Number.isInteger(c.supply) || c.supply < 1 || c.supply > 100000) errors.push('supply');
  if (!Number.isInteger(c.per_wallet_limit) || c.per_wallet_limit < 1 || c.per_wallet_limit > 100) errors.push('per_wallet_limit');
  if (isNaN(new Date(c.mint_start).getTime())) errors.push('mint_start');
  if (errors.length) return json({ error: 'Invalid fields: ' + errors.join(', ') }, 422);

  // Verify signatures exactly as anyone can on the Verify page.
  let pk: Uint8Array, sig: Uint8Array, bind: Uint8Array;
  try {
    pk = base64.decode(body.pq_public_key); sig = base64.decode(body.pq_signature); bind = base58.decode(body.wallet_binding_signature);
  } catch { return json({ error: 'Malformed signature encoding' }, 422); }
  const commitment = buildCommitment(c);
  const root = bytesToHex(sha256(utf8ToBytes(canonicalize(commitment))));
  const fp = bytesToHex(sha256(pk));
  let pqOk = false, bindOk = false;
  try { pqOk = ml_dsa65.verify(sig, utf8ToBytes(COMMIT_PREFIX + root), pk); } catch { pqOk = false; }
  const msg = bindingMessage(c.creator_wallet, fp);
  try { bindOk = ed25519.verify(bind, utf8ToBytes(msg), base58.decode(c.creator_wallet)); } catch { bindOk = false; }
  if (!pqOk) return json({ error: 'ML-DSA-65 signature does not match the committed content.' }, 422);
  if (!bindOk) return json({ error: 'Wallet signature does not bind this key to the creator wallet.' }, 422);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { count } = await db.from('pqn_collections').select('id', { count: 'exact', head: true })
    .eq('creator_wallet', c.creator_wallet).gte('created_at', new Date(Date.now() - 864e5).toISOString());
  if ((count ?? 0) >= 5) return json({ error: 'This wallet already launched 5 collections in the last 24 hours.' }, 429);

  const { data, error } = await db.from('pqn_collections').insert({
    slug: c.slug, name: c.name.trim(), symbol: c.symbol, description: c.description, creator_name: c.creator_name.trim(),
    creator_wallet: c.creator_wallet, website_url: c.website_url || null, x_url: c.x_url || null, discord_url: c.discord_url || null,
    cover_url: c.cover_url || null, cover_sha256: c.cover_sha256 || null, art_style: c.art_style, art_seed: c.art_seed,
    art_palette: c.art_palette, traits: c.traits, metadata_uri: c.metadata_uri || null, mint_price_sol: price,
    supply: c.supply, per_wallet_limit: c.per_wallet_limit, mint_start: commitment.mint_start,
    treasury_wallet: c.treasury_wallet || c.creator_wallet, campaign_opt_in: !!c.campaign_opt_in,
    commitment, content_root: root, pq_scheme: 'ML-DSA-65', pq_public_key: body.pq_public_key, pq_key_fingerprint: fp,
    pq_signature: body.pq_signature, wallet_binding_message: msg, wallet_binding_signature: body.wallet_binding_signature,
    signed_at: new Date().toISOString(), review_status: 'listed',
  }).select('slug').single();
  if (error) {
    if (error.code === '23505') return json({ error: 'This URL slug is already taken. Choose another one.' }, 409);
    return json({ error: error.message }, 500);
  }
  return json({ slug: data.slug, content_root: root });
});
