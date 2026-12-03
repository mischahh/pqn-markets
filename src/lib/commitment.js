// Shared by the web app, the seed script and the launch edge function.
// A commitment is the exact content a creator signs with ML-DSA-65.

/** Deterministic JSON: object keys sorted, undefined dropped. */
export function canonicalize(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort()
      .filter((k) => value[k] !== undefined)
      .map((k) => JSON.stringify(k) + ':' + canonicalize(value[k]))
      .join(',') + '}';
  }
  return JSON.stringify(value);
}

export function coverDescriptor(c) {
  if (c.cover_sha256) return 'sha256:' + c.cover_sha256;
  return `generative:${c.art_style}:${c.art_seed}:${(c.art_palette || []).join(',')}`;
}

export function buildCommitment(c) {
  return {
    v: 1,
    slug: c.slug,
    name: c.name,
    symbol: c.symbol,
    description: c.description || '',
    creator_wallet: c.creator_wallet,
    supply: Number(c.supply),
    mint_price_lamports: String(Math.round(Number(c.mint_price_sol) * 1e9)),
    mint_start: new Date(c.mint_start).toISOString(),
    cover: coverDescriptor(c),
    traits: c.traits || [],
    metadata_uri: c.metadata_uri || null,
  };
}

export const COMMIT_PREFIX = 'PQN-COMMIT-v1:';

export function bindingMessage(wallet, fingerprint) {
  return `PQN Markets key binding\nWallet: ${wallet}\nScheme: ML-DSA-65\nKey fingerprint: ${fingerprint}`;
}
