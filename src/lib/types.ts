export type MintStatus = 'minting' | 'upcoming' | 'sold_out' | 'ended';
export type ArtStyle = 'rings' | 'grid' | 'stripes' | 'blocks' | 'arcs';

export interface Collection {
  id: string; slug: string; name: string; symbol: string; description: string;
  creator_name: string; creator_wallet: string;
  website_url: string | null; x_url: string | null; discord_url: string | null;
  cover_url: string | null; cover_sha256: string | null;
  art_style: ArtStyle; art_seed: number; art_palette: string[];
  traits: { type: string }[]; metadata_uri: string | null;
  mint_price_sol: number; supply: number; minted: number; per_wallet_limit: number;
  mint_start: string; mint_end: string | null; treasury_wallet: string;
  content_root: string | null; pq_scheme: string | null; pq_key_fingerprint: string | null; signed_at: string | null;
  protection_program: string | null; protection_enforced_at: string | null;
  review_status: 'pending' | 'listed' | 'rejected'; is_demo: boolean; created_at: string;
  mint_status: MintStatus; is_signed: boolean; is_protected: boolean; mints_7d: number;
  active_campaign_id: string | null;
}

export interface SignedRecord {
  slug: string; name: string; symbol: string; description: string; creator_wallet: string; supply: number;
  mint_price_sol: number; mint_start: string; art_style: ArtStyle; art_seed: number; art_palette: string[];
  cover_sha256: string | null; traits: { type: string }[]; metadata_uri: string | null;
  commitment: Record<string, unknown> | null; content_root: string | null; pq_scheme: string | null;
  pq_public_key: string | null; pq_key_fingerprint: string | null; pq_signature: string | null;
  wallet_binding_message: string | null; wallet_binding_signature: string | null; signed_at: string | null;
  protection_program: string | null; protection_enforced_at: string | null;
}

export interface Campaign {
  id: string; slug: string; name: string; summary: string; starts_at: string; ends_at: string;
  opening_pool_sol: number; settled_at: string | null; winner_collection_id: string | null;
  settled_pool_sol: number | null; nfts_purchased: number | null; nfts_burned: number | null; settlement_tx: string | null;
  is_demo: boolean; status: 'upcoming' | 'active' | 'ended' | 'settled'; pool_sol: number; entry_count: number;
  winner_name: string | null; winner_slug: string | null;
}

export interface BoardRow {
  campaign_id: string; collection_id: string; new_holders: number; volume_sol: number; joined_at: string;
  score: number; rank: number; slug: string; name: string; art_style: ArtStyle; art_seed: number; art_palette: string[];
  cover_url: string | null; is_demo: boolean;
}

export interface Epoch {
  id: number; epoch: number; effective_from: string; buyback_bps: number; operating_bps: number; campaign_bps: number; rationale: string;
}

export interface RevenueTotals { total_sol: number; buyback_sol: number; operating_sol: number; campaign_sol: number; event_count: number; }

export interface RevenueEvent {
  id: string; occurred_at: string; source: 'mint_fee' | 'secondary_fee' | 'launch_fee'; amount_sol: number;
  collection_id: string | null; tx_signature: string | null; network: string; is_demo: boolean;
  pqn_collections?: { name: string; slug: string } | null;
}
