import { Link } from 'react-router-dom';
import type { Collection } from '../lib/types';
import { Artwork } from './Artwork';
import { SecurityBadges } from './Badges';
import { date, int, progress, sol } from '../lib/format';

export function CollectionCard({ c }: { c: Collection }) {
  const p = progress(c.minted, c.supply);
  const meta = c.mint_status === 'upcoming' ? `Mints ${date(c.mint_start, { month: 'short', day: 'numeric' })}`
    : c.mint_status === 'sold_out' ? 'Sold out' : c.mint_status === 'ended' ? 'Mint ended' : `${Math.round(p * 100)}% minted`;
  return (
    <Link to={`/collections/${c.slug}`} className="ccard">
      <div className="art"><Artwork style={c.art_style} seed={c.art_seed} palette={c.art_palette} coverUrl={c.cover_url} title={c.name} /></div>
      <div>
        <div className="ccard-top">
          <span className="ccard-name">{c.name}</span>
          <span className="ccard-price num">{sol(c.mint_price_sol)} SOL</span>
        </div>
        <div className="ccard-meta num"><span>{meta}</span><span>{int(c.minted)} / {int(c.supply)}</span></div>
        <div className="progress mt-8" aria-hidden><span style={{ width: `${p * 100}%` }} /></div>
      </div>
      <div className="ccard-foot">
        <SecurityBadges c={c} />
        {c.active_campaign_id && <span className="xs muted">In Revival</span>}
      </div>
    </Link>
  );
}

export function CardSkeletons({ n = 4 }: { n?: number }) {
  return (
    <div className="grid-cards" aria-busy="true" aria-label="Loading collections">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="ccard">
          <div className="skel" style={{ aspectRatio: '1', borderRadius: 10 }} />
          <div className="skel" style={{ height: 18, width: '70%' }} />
          <div className="skel" style={{ height: 12, width: '45%' }} />
        </div>
      ))}
    </div>
  );
}
