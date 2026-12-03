import { supabase } from './supabase';
import type { BoardRow, Campaign, Collection, Epoch, RevenueEvent, RevenueTotals, SignedRecord } from './types';

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}
const num = <T extends Record<string, any>>(row: T, keys: (keyof T)[]): T => {
  const out: any = { ...row };
  for (const k of keys) if (out[k] != null) out[k] = Number(out[k]);
  return out;
};
const normCol = (c: Collection) => num(c, ['mint_price_sol']);
const normCamp = (c: Campaign) => num(c, ['pool_sol', 'opening_pool_sol', 'settled_pool_sol']);

export async function listCollections(): Promise<Collection[]> {
  const data = must(await supabase.from('pqn_collections_v').select('*').eq('review_status', 'listed').order('created_at', { ascending: false }));
  return (data as Collection[]).map(normCol);
}

export async function getCollection(slug: string): Promise<Collection | null> {
  const data = must(await supabase.from('pqn_collections_v').select('*').eq('slug', slug).maybeSingle());
  return data ? normCol(data as Collection) : null;
}

export async function getSignedRecord(slug: string): Promise<SignedRecord | null> {
  const data = must(await supabase.from('pqn_collections').select(
    'slug,name,symbol,description,creator_wallet,supply,mint_price_sol,mint_start,art_style,art_seed,art_palette,cover_sha256,traits,metadata_uri,commitment,content_root,pq_scheme,pq_public_key,pq_key_fingerprint,pq_signature,wallet_binding_message,wallet_binding_signature,signed_at,protection_program,protection_enforced_at'
  ).eq('slug', slug).maybeSingle());
  return data ? num(data as SignedRecord, ['mint_price_sol']) : null;
}

export async function listCampaigns(): Promise<Campaign[]> {
  const data = must(await supabase.from('pqn_campaigns_v').select('*').order('starts_at', { ascending: false }));
  return (data as Campaign[]).map(normCamp);
}

/** The campaign to feature: the active one, else the next upcoming, else the latest. */
export async function getFeaturedCampaign(): Promise<Campaign | null> {
  const all = await listCampaigns();
  return all.find((c) => c.status === 'active') || all.find((c) => c.status === 'upcoming') || all[0] || null;
}

export async function getBoard(campaignId: string, limit?: number): Promise<BoardRow[]> {
  let q = supabase.from('pqn_campaign_board').select('*').eq('campaign_id', campaignId).order('rank', { ascending: true });
  if (limit) q = q.limit(limit);
  return (must(await q) as BoardRow[]).map((r) => num(r, ['volume_sol']));
}

export async function getEpochs(): Promise<Epoch[]> {
  return must(await supabase.from('pqn_revenue_epochs').select('*').order('effective_from', { ascending: false })) as Epoch[];
}

export async function getCurrentEpoch(): Promise<Epoch | null> {
  const data = must(await supabase.from('pqn_revenue_current').select('*').maybeSingle());
  return (data as unknown as Epoch) ?? null;
}

export async function getRevenueTotals(): Promise<RevenueTotals> {
  const data = must(await supabase.from('pqn_revenue_totals').select('*').single());
  return num(data as unknown as RevenueTotals, ['total_sol', 'buyback_sol', 'operating_sol', 'campaign_sol']);
}

export async function getRevenueEvents(limit = 20): Promise<RevenueEvent[]> {
  const data = must(await supabase.from('pqn_revenue_events').select('*, pqn_collections(name, slug)').order('occurred_at', { ascending: false }).limit(limit));
  return (data as RevenueEvent[]).map((r) => num(r, ['amount_sol']));
}

export async function getSettings(): Promise<Record<string, string>> {
  const data = must(await supabase.from('pqn_settings').select('key,value')) as { key: string; value: string }[];
  return Object.fromEntries(data.map((r) => [r.key, r.value]));
}

export async function invokeFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = error.message;
    try {
      const ctx = (error as any).context as Response | undefined;
      if (ctx && typeof ctx.json === 'function') { const j = await ctx.json(); if (j?.error) message = j.error; }
    } catch { /* keep default message */ }
    throw new Error(message);
  }
  return data as T;
}
