import { Link } from 'react-router-dom';
import type { BoardRow, Campaign } from '../lib/types';
import { Leaderboard } from './Leaderboard';
import { Countdown } from './Countdown';
import { date, sol } from '../lib/format';
import { Skel } from './States';

const STATUS: Record<Campaign['status'], string> = { active: 'Live', upcoming: 'Starts soon', ended: 'Settling', settled: 'Settled' };

/** Same component and data as the Revival page summary. */
export function CampaignCard({ campaign, rows, limit = 3 }: { campaign: Campaign; rows: BoardRow[]; limit?: number }) {
  const pool = campaign.status === 'settled' ? campaign.settled_pool_sol ?? campaign.pool_sol : campaign.pool_sol;
  return (
    <div className="campaign-card">
      <div className="cc-head">
        <div className="between">
          <span className="xs muted">The NFT Revival</span>
          <span className={`badge ${campaign.status === 'active' ? 'badge-ok badge-live' : ''}`}>{STATUS[campaign.status]}</span>
        </div>
        <h3 className="h3">{campaign.name}</h3>
      </div>
      <div className="cc-stats">
        <div>
          <div className="stat-label">Campaign pool</div>
          <div className="stat-value num">{sol(pool, 2)}<small>SOL</small></div>
        </div>
        <div>
          <div className="stat-label">{campaign.status === 'active' ? 'Ends in' : campaign.status === 'upcoming' ? 'Starts' : 'Ended'}</div>
          <div className="stat-value" style={{ fontSize: 22, marginTop: 4 }}>
            {campaign.status === 'active' ? <Countdown to={campaign.ends_at} compact /> : campaign.status === 'upcoming' ? date(campaign.starts_at, { month: 'short', day: 'numeric' }) : date(campaign.ends_at, { month: 'short', day: 'numeric' })}
          </div>
        </div>
      </div>
      <div className="cc-board">
        {rows.length ? <Leaderboard rows={rows.slice(0, limit)} /> : <p className="small muted" style={{ padding: '16px 0' }}>No collections entered yet.</p>}
      </div>
      <div className="cc-foot">
        <span>Pool funds NFT buybacks and burns</span>
        <Link to="/revival" className="link link-arrow">Full leaderboard</Link>
      </div>
    </div>
  );
}

export function CampaignCardSkeleton() {
  return (
    <div className="campaign-card" aria-busy="true">
      <div className="cc-head"><Skel h={12} w={100} /><Skel h={24} w={180} /></div>
      <div className="cc-stats"><div><Skel h={36} /></div><div><Skel h={36} /></div></div>
      <div className="cc-board" style={{ padding: 22, display: 'grid', gap: 16 }}><Skel h={40} /><Skel h={40} /><Skel h={40} /></div>
    </div>
  );
}
