import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { base58, base64 } from '@scure/base';
import { canonicalize, buildCommitment, COMMIT_PREFIX, bindingMessage } from './commitment.js';
import type { SignedRecord } from './types';

export type CheckState = 'pass' | 'fail' | 'skip';
export interface Check { id: string; title: string; detail: string; state: CheckState; ms?: number }
export interface FieldMatch { field: string; committed: string; listed: string; ok: boolean }

const time = <T,>(fn: () => T): [T, number] => { const t = performance.now(); const v = fn(); return [v, performance.now() - t]; };

/** Re-runs every check locally. Nothing here trusts the server's own "is_signed" flag. */
export function verifyRecord(r: SignedRecord): { checks: Check[]; fields: FieldMatch[]; ok: boolean } {
  const checks: Check[] = [];
  if (!r.commitment || !r.pq_signature || !r.pq_public_key || !r.wallet_binding_signature) {
    return { checks: [{ id: 'present', title: 'Signature on record', detail: 'This collection has no post-quantum signature to verify.', state: 'fail' }], fields: [], ok: false };
  }
  const commitment = r.commitment as Record<string, unknown>;

  const [root, t1] = time(() => bytesToHex(sha256(utf8ToBytes(canonicalize(commitment)))));
  checks.push({ id: 'root', title: 'Content root matches', ms: t1, state: root === r.content_root ? 'pass' : 'fail',
    detail: root === r.content_root ? `SHA-256 of the committed content is ${root}.` : `Recomputed ${root}, but the record says ${r.content_root}.` });

  let pk: Uint8Array | null = null, sig: Uint8Array | null = null;
  try { pk = base64.decode(r.pq_public_key); sig = base64.decode(r.pq_signature); } catch { /* handled below */ }
  const fp = pk ? bytesToHex(sha256(pk)) : '';
  const fpOk = !!pk && fp === r.pq_key_fingerprint;
  checks.push({ id: 'fp', title: 'Key fingerprint matches', state: fpOk ? 'pass' : 'fail',
    detail: fpOk ? `ML-DSA-65 public key (${pk!.length} bytes) hashes to ${fp}.` : 'The published key does not match its fingerprint.' });

  let pqOk = false; let t2 = 0;
  if (pk && sig) { try { [pqOk, t2] = time(() => ml_dsa65.verify(sig!, utf8ToBytes(COMMIT_PREFIX + root), pk!)); } catch { pqOk = false; } }
  checks.push({ id: 'pq', title: 'ML-DSA-65 signature is valid', ms: t2, state: pqOk ? 'pass' : 'fail',
    detail: pqOk ? `The ${sig!.length}-byte signature verifies against the content root with the published key.` : 'The post-quantum signature does not verify for this content.' });

  const wallet = String(commitment.creator_wallet ?? '');
  const msg = bindingMessage(wallet, fp);
  let bindOk = false; let t3 = 0;
  try { [bindOk, t3] = time(() => ed25519.verify(base58.decode(r.wallet_binding_signature!), utf8ToBytes(msg), base58.decode(wallet))); } catch { bindOk = false; }
  checks.push({ id: 'bind', title: 'Key is bound to the creator wallet', ms: t3, state: bindOk ? 'pass' : 'fail',
    detail: bindOk ? `The wallet ${wallet} signed a message authorising this ML-DSA-65 key.` : 'The creator wallet did not sign this key binding.' });

  const live = buildCommitment(r) as Record<string, unknown>;
  const fields: FieldMatch[] = ['name', 'symbol', 'supply', 'mint_price_lamports', 'mint_start', 'cover', 'creator_wallet', 'description', 'traits', 'metadata_uri'].map((f) => {
    const a = canonicalize(commitment[f] ?? null), b = canonicalize(live[f] ?? null);
    return { field: f, committed: a, listed: b, ok: a === b };
  });
  const allMatch = fields.every((f) => f.ok);
  checks.push({ id: 'listing', title: 'Listing matches the commitment', state: allMatch ? 'pass' : 'fail',
    detail: allMatch ? 'Name, supply, price, artwork and creator shown on PQN Markets are exactly what was signed.' : 'Some listed details differ from what the creator signed. See the table below.' });

  return { checks, fields, ok: checks.every((c) => c.state === 'pass') };
}
