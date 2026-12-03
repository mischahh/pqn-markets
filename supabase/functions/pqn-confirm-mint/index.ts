// Confirms a mint on Solana Devnet before recording it. The transaction must pay
// the collection treasury and the platform fee from the minting wallet and create
// one Metaplex Core NFT per unit.
import { createClient, base58, cors, json } from '../_shared/deps.ts';

const RPC = 'https://api.devnet.solana.com';
const CORE = 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getTx(signature: string) {
  for (let i = 0; i < 10; i++) {
    const res = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'getTransaction',
      params: [signature, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }],
    }) });
    const out = await res.json();
    if (out.result) return out.result;
    await sleep(2000);
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON body' }, 400); }
  const { slug, signature, wallet } = body ?? {};
  const quantity = Number(body?.quantity);
  try { if (base58.decode(wallet).length !== 32 || base58.decode(signature).length !== 64) throw 0; } catch { return json({ error: 'Invalid wallet or signature' }, 422); }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 3) return json({ error: 'Invalid quantity' }, 422);
  const assets: string[] = Array.isArray(body?.assets) ? body.assets : [];
  try { if (assets.length !== quantity || assets.some((a) => base58.decode(a).length !== 32)) throw 0; } catch { return json({ error: 'Invalid NFT asset list' }, 422); }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: c } = await db.from('pqn_collections_v').select('*').eq('slug', slug).maybeSingle();
  if (!c) return json({ error: 'Collection not found' }, 404);
  if (c.mint_status !== 'minting' || c.review_status !== 'listed') return json({ error: 'This collection is not minting.' }, 409);
  const { data: settings } = await db.from('pqn_settings').select('key,value');
  const s = Object.fromEntries((settings ?? []).map((r: any) => [r.key, r.value]));
  const priceLamports = Math.round(Number(c.mint_price_sol) * 1e9) * quantity;
  const feeLamports = Math.floor(priceLamports * Number(s.platform_fee_bps ?? 0) / 10000);

  const { data: prior } = await db.from('pqn_mints').select('quantity').eq('collection_id', c.id).eq('wallet', wallet);
  const already = (prior ?? []).reduce((a: number, r: any) => a + r.quantity, 0);
  if (already + quantity > c.per_wallet_limit) return json({ error: `Wallet limit is ${c.per_wallet_limit} per wallet.` }, 409);

  const tx = await getTx(signature);
  if (!tx) return json({ error: 'Transaction not found on Devnet yet. Try again in a moment.' }, 404);
  if (tx.meta?.err) return json({ error: 'Transaction failed on chain.' }, 422);
  const signers = (tx.transaction.message.accountKeys ?? []).filter((k: any) => k.signer).map((k: any) => k.pubkey);
  if (!signers.includes(wallet)) return json({ error: 'Transaction was not signed by this wallet.' }, 422);
  const transfers = (tx.transaction.message.instructions ?? [])
    .filter((ix: any) => ix.program === 'system' && ix.parsed?.type === 'transfer')
    .map((ix: any) => ix.parsed.info);
  const paid = (to: string, lamports: number) => lamports === 0 || transfers.some((t: any) => t.source === wallet && t.destination === to && Number(t.lamports) === lamports);
  if (!paid(c.treasury_wallet, priceLamports)) return json({ error: 'Payment to the collection treasury does not match.' }, 422);
  if (!paid(s.platform_wallet, feeLamports)) return json({ error: 'Platform fee payment does not match.' }, 422);

  // Every claimed NFT must be a Metaplex Core asset created in this transaction.
  const keys = (tx.transaction.message.accountKeys ?? []).map((k: any) => k.pubkey);
  const coreCreates = (tx.transaction.message.instructions ?? []).filter((ix: any) => ix.programId === CORE);
  if (coreCreates.length !== quantity || !assets.every((a) => keys.includes(a) && signers.includes(a))) {
    return json({ error: 'The transaction did not create the expected NFTs.' }, 422);
  }

  const { data, error } = await db.rpc('pqn_record_mint', {
    p_collection_id: c.id, p_wallet: wallet, p_quantity: quantity,
    p_amount_sol: priceLamports / 1e9, p_fee_sol: feeLamports / 1e9, p_tx: signature, p_assets: assets,
  });
  if (error) {
    const msg = error.message.includes('duplicate_tx') ? 'This transaction was already recorded.' : error.message.includes('exceeds_supply') ? 'Not enough supply left.' : error.message;
    return json({ error: msg }, 409);
  }
  return json({ ok: true, ...data, signature, assets });
});
