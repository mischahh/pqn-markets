import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '../lib/useQuery';
import { listCollections } from '../lib/api';
import { CardSkeletons, CollectionCard } from '../components/CollectionCard';
import { Empty, ErrorState } from '../components/States';
import { Search } from '../components/Icons';
import type { Collection } from '../lib/types';

const SORTS: Record<string, { label: string; fn: (a: Collection, b: Collection) => number }> = {
  default: { label: 'Recommended', fn: (a, b) => rankStatus(a) - rankStatus(b) || b.mints_7d - a.mints_7d },
  trending: { label: 'Trending (mints, 7 days)', fn: (a, b) => b.mints_7d - a.mints_7d },
  newest: { label: 'Newest', fn: (a, b) => +new Date(b.created_at) - +new Date(a.created_at) },
  progress: { label: 'Most minted', fn: (a, b) => b.minted / b.supply - a.minted / a.supply },
  price_asc: { label: 'Price: low to high', fn: (a, b) => a.mint_price_sol - b.mint_price_sol },
  price_desc: { label: 'Price: high to low', fn: (a, b) => b.mint_price_sol - a.mint_price_sol },
};
const ORDER = { minting: 0, upcoming: 1, sold_out: 2, ended: 3 } as const;
function rankStatus(c: Collection) { return ORDER[c.mint_status]; }

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const qText = params.get('q') ?? '';
  const status = params.get('status') ?? 'all';
  const security = params.get('security') ?? 'any';
  const campaign = params.get('campaign') ?? 'any';
  const sort = SORTS[params.get('sort') ?? 'default'] ? (params.get('sort') ?? 'default') : 'default';
  const set = (k: string, v: string, def: string) => {
    const p = new URLSearchParams(params);
    if (v === def || v === '') p.delete(k); else p.set(k, v);
    setParams(p, { replace: true });
  };
  const q = useQuery('collections', listCollections);

  const items = useMemo(() => {
    if (!q.data) return [];
    const t = qText.trim().toLowerCase();
    return q.data
      .filter((c) => !t || c.name.toLowerCase().includes(t) || c.creator_name.toLowerCase().includes(t) || c.symbol.toLowerCase().includes(t))
      .filter((c) => status === 'all' || c.mint_status === status)
      .filter((c) => security === 'any' || (security === 'signed' ? c.is_signed : security === 'protected' ? c.is_protected : !c.is_signed))
      .filter((c) => campaign === 'any' || (campaign === 'in' ? !!c.active_campaign_id : !c.active_campaign_id))
      .sort(SORTS[sort].fn);
  }, [q.data, qText, status, security, campaign, sort]);
  const filtered = qText || status !== 'all' || security !== 'any' || campaign !== 'any';

  return (
    <div className="container" style={{ paddingBottom: 96 }}>
      <div className="page-head">
        <h1 className="h1">Explore</h1>
        <p className="lead">Every collection listed on PQN Markets. Security, mint status and campaign entry are shown separately.</p>
      </div>
      <div className="toolbar" role="search">
        <label className="search">
          <span className="sr-only">Search collections</span>
          <Search />
          <input className="input" type="search" placeholder="Search by name, creator or symbol" value={qText} onChange={(e) => set('q', e.target.value, '')} />
        </label>
        <label><span className="sr-only">Mint status</span>
          <select className="select" value={status} onChange={(e) => set('status', e.target.value, 'all')}>
            <option value="all">All statuses</option><option value="minting">Minting</option><option value="upcoming">Upcoming</option><option value="sold_out">Sold out</option><option value="ended">Ended</option>
          </select>
        </label>
        <label><span className="sr-only">Security</span>
          <select className="select" value={security} onChange={(e) => set('security', e.target.value, 'any')}>
            <option value="any">Any security</option><option value="signed">PQ Signed</option><option value="protected">PQ Protected</option><option value="unsigned">Not signed</option>
          </select>
        </label>
        <label><span className="sr-only">Campaign</span>
          <select className="select" value={campaign} onChange={(e) => set('campaign', e.target.value, 'any')}>
            <option value="any">Any campaign</option><option value="in">In current Revival</option><option value="out">Not entered</option>
          </select>
        </label>
        <label><span className="sr-only">Sort</span>
          <select className="select" value={sort} onChange={(e) => set('sort', e.target.value, 'default')}>
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
      </div>
      {q.error ? <ErrorState error={q.error} onRetry={q.reload} /> : q.loading ? <CardSkeletons n={8} /> : (
        <>
          <div className="result-meta">
            <span className="num">{items.length} {items.length === 1 ? 'collection' : 'collections'}</span>
            {filtered && <button className="btn btn-ghost btn-sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
          </div>
          {items.length ? <div className="grid-cards">{items.map((c) => <CollectionCard key={c.id} c={c} />)}</div>
            : <Empty title="No collections match" body={filtered ? 'Try a different search or remove a filter.' : 'No collections are listed yet.'}
                action={filtered ? <button className="btn btn-secondary btn-sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button> : <Link className="btn btn-primary btn-sm" to="/launch">Launch a collection</Link>} />}
          {sort === 'trending' && <p className="xs muted mt-32">Trending ranks collections by the number of NFTs minted in the last 7 days.</p>}
        </>
      )}
    </div>
  );
}
