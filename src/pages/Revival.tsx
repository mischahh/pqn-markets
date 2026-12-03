import { Link } from 'react-router-dom';
import { useQuery } from '../lib/useQuery';
import { getBoard, getFeaturedCampaign, listCampaigns } from '../lib/api';
import { CampaignCardSkeleton } from '../components/CampaignCard';
import { Countdown } from '../components/Countdown';
import { Artwork } from '../components/Artwork';
import { DemoBadge } from '../components/Badges';
import { Empty, ErrorState, Skel } from '../components/States';
import { date, int, sol } from '../lib/format';
import { explorerTx } from '../config';
import { NightScene } from '../components/NightScene';

export default function Revival() {
  const camp = useQuery('campaign:featured', getFeaturedCampaign);
  const all = useQuery('campaigns', listCampaigns);
  const c = camp.data;
  const board = useQuery(c ? `board:${c.id}` : null, () => getBoard(c!.id));
  const past = (all.data ?? []).filter((k) => k.status === 'settled');
  const total = c ? new Date(c.ends_at).getTime() - new Date(c.starts_at).getTime() : 1;
  const elapsed = c ? Math.min(1, Math.max(0, (Date.now() - new Date(c.starts_at).getTime()) / total)) : 0;

  return (
    <>
      <section className="dark scene-head">
        <NightScene />
        <div className="container stack-lg">
          <span className="eyebrow">The NFT Revival</span>
          {camp.error ? <ErrorState error={camp.error} onRetry={camp.reload} /> : !c ? (camp.loading ? <Skel h={80} /> : <p className="lead">No campaign is scheduled yet.</p>) : (
            <>
              <div className="between" style={{ alignItems: 'end' }}>
                <div className="stack-sm">
                  <h1 className="h1">{c.name}</h1>
                  <p className="lead">{c.summary}</p>
                </div>
                {c.is_demo && <span className="badge badge-demo" style={{ color: 'var(--dark-muted)' }}>Demo campaign</span>}
              </div>
              <div className="three-col" style={{ borderTop: '1px solid var(--dark-line)', paddingTop: 28 }}>
                <div><div className="stat-label">Campaign pool</div><div className="stat-value num" style={{ fontSize: 44 }}>{sol(c.pool_sol, 2)}<small>SOL</small></div><p className="xs muted mt-8">Grows with every platform fee during the campaign.</p></div>
                <div><div className="stat-label">{c.status === 'active' ? 'Ends in' : c.status === 'upcoming' ? 'Starts' : 'Ended'}</div><div className="stat-value" style={{ fontSize: 32, marginTop: 6 }}>{c.status === 'active' ? <Countdown to={c.ends_at} /> : date(c.status === 'upcoming' ? c.starts_at : c.ends_at)}</div>
                  <div className="progress mt-16" style={{ background: 'var(--dark-line)' }}><span style={{ width: `${elapsed * 100}%`, background: 'var(--accent)' }} /></div>
                  <p className="xs muted mt-8">{date(c.starts_at)} – {date(c.ends_at)}</p></div>
                <div><div className="stat-label">Collections competing</div><div className="stat-value num" style={{ fontSize: 44 }}>{c.entry_count}</div></div>
              </div>
            </>
          )}
        </div>
      </section>

      <div className="container section-tight">
        <div className="two-col" style={{ gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', gap: 48, alignItems: 'start' }}>
          <section aria-labelledby="lb-h">
            <div className="between" style={{ marginBottom: 16 }}><h2 id="lb-h" className="h3">Leaderboard</h2><span className="xs muted">Updated with every mint</span></div>
            {board.error ? <ErrorState error={board.error} onRetry={board.reload} /> : !board.data ? <CampaignCardSkeleton /> : board.data.length === 0 ? (
              <Empty title="No collections entered yet" body="Signed collections minting on PQN Markets join automatically." action={<Link to="/launch" className="btn btn-secondary btn-sm">Launch a collection</Link>} />
            ) : (
              <div className="panel table-wrap">
                <table className="table num">
                  <thead><tr><th style={{ width: 48 }}>#</th><th>Collection</th><th className="r">New holders</th><th className="r">Volume</th><th className="r">Score</th></tr></thead>
                  <tbody>{board.data.map((r) => (
                    <tr key={r.collection_id}>
                      <td className="muted">{r.rank}</td>
                      <td><Link to={`/collections/${r.slug}`} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}>
                        <span style={{ width: 36, height: 36, borderRadius: 6, overflow: 'hidden', flex: 'none' }}><Artwork style={r.art_style} seed={r.art_seed} palette={r.art_palette} coverUrl={r.cover_url} /></span>
                        <span style={{ fontWeight: 500 }}>{r.name}</span>{r.is_demo && <DemoBadge />}</Link></td>
                      <td className="r">{int(r.new_holders)}</td>
                      <td className="r">{sol(r.volume_sol)} SOL</td>
                      <td className="r" style={{ fontWeight: 600 }}>{int(r.score)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
          <aside className="stack-lg">
            <div className="stack">
              <h2 className="h3">How it works</h2>
              <div className="panel">
                {[
                  ['Eligibility', 'PQ Signed collections that are listed and mint on PQN Markets during the season. Entry is automatic and creators can opt out at launch.'],
                  ['Scoring', '10 points for every wallet that mints or buys for the first time during the campaign, plus 20 points per SOL of campaign volume.'],
                  ['Pool', 'The campaign share of every platform fee flows into the pool. The current share is set by the revenue epoch.'],
                  ['Settlement', 'After the end date, the pool buys NFTs from the winning collection at market prices and burns them. Transactions are published here.'],
                ].map(([t, d]) => (
                  <div key={t} style={{ padding: '16px 20px', borderTop: '1px solid var(--line)' }} className="stack-sm"><strong className="small">{t}</strong><p className="small muted">{d}</p></div>
                ))}
              </div>
              <p className="small muted">The pool is never paid out to creators. It removes NFTs from circulation for the benefit of all holders of the winning collection.</p>
              <Link to="/docs#revival" className="link link-arrow small">Full campaign rules</Link>
            </div>
          </aside>
        </div>

        <section className="mt-48" aria-labelledby="past-h">
          <h2 id="past-h" className="h3" style={{ marginBottom: 16 }}>Past campaigns</h2>
          {all.error ? <ErrorState error={all.error} /> : !all.data ? <Skel h={80} /> : past.length === 0 ? <Empty title="No settled campaigns yet" /> : (
            <div className="panel table-wrap">
              <table className="table num">
                <thead><tr><th>Campaign</th><th>Period</th><th>Winner</th><th className="r">Pool</th><th className="r">NFTs bought & burned</th><th className="r">Settlement</th></tr></thead>
                <tbody>{past.map((k) => (
                  <tr key={k.id}>
                    <td style={{ fontWeight: 500 }}>{k.name}</td>
                    <td className="muted">{date(k.starts_at, { month: 'short', day: 'numeric' })} – {date(k.ends_at)}</td>
                    <td>{k.winner_slug ? <Link className="link" to={`/collections/${k.winner_slug}`}>{k.winner_name}</Link> : '—'}</td>
                    <td className="r">{sol(k.settled_pool_sol ?? k.pool_sol, 2)} SOL</td>
                    <td className="r">{k.nfts_burned != null ? int(k.nfts_burned) : '—'}</td>
                    <td className="r">{k.settlement_tx ? <a className="link" href={explorerTx(k.settlement_tx)} target="_blank" rel="noreferrer">Transaction</a> : <span className="xs muted">{k.is_demo ? 'Demo record' : 'Pending'}</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
