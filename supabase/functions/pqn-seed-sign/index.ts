// One-time signer for demo collections. Generates real ML-DSA-65 keys and
// Ed25519 wallet bindings, then removes its own work list. Idempotent and inert once done.
import { createClient, ml_dsa65, ed25519, sha256, bytesToHex, utf8ToBytes, randomBytes, base58, base64, cors, json } from '../_shared/deps.ts';
import { canonicalize, buildCommitment, COMMIT_PREFIX, bindingMessage } from '../_shared/commitment.js';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: setting } = await db.from('pqn_settings').select('value').eq('key', 'seed_sign_slugs').maybeSingle();
  if (!setting) return json({ done: true, signed: 0 });
  const slugs = setting.value.split(',').filter(Boolean);
  const { data: rows, error } = await db.from('pqn_collections').select('*').in('slug', slugs).eq('is_demo', true).is('pq_signature', null);
  if (error) return json({ error: error.message }, 500);
  let signed = 0;
  for (const row of rows ?? []) {
    const walletSk = randomBytes(32);
    const creator_wallet = base58.encode(ed25519.getPublicKey(walletSk));
    const kp = ml_dsa65.keygen(randomBytes(32));
    const fp = bytesToHex(sha256(kp.publicKey));
    const commitment = buildCommitment({ ...row, creator_wallet });
    const root = bytesToHex(sha256(utf8ToBytes(canonicalize(commitment))));
    const sig = ml_dsa65.sign(utf8ToBytes(COMMIT_PREFIX + root), kp.secretKey);
    const msg = bindingMessage(creator_wallet, fp);
    const bind = ed25519.sign(utf8ToBytes(msg), walletSk);
    const signedAt = new Date(Math.min(Date.now(), new Date(row.mint_start).getTime() - 3 * 864e5)).toISOString();
    const { error: upErr } = await db.from('pqn_collections').update({
      creator_wallet, commitment, content_root: root, pq_scheme: 'ML-DSA-65', pq_public_key: base64.encode(kp.publicKey),
      pq_key_fingerprint: fp, pq_signature: base64.encode(sig), wallet_binding_message: msg,
      wallet_binding_signature: base58.encode(bind), signed_at: signedAt,
    }).eq('id', row.id);
    if (upErr) return json({ error: upErr.message, signed }, 500);
    signed++;
  }
  await db.from('pqn_settings').delete().eq('key', 'seed_sign_slugs');
  return json({ done: true, signed });
});
