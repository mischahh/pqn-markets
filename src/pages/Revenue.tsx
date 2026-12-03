import { useQuery } from '../lib/useQuery';
import { getCurrentEpoch, getEpochs, getRevenueEvents, getRevenueTotals, getSettings } from '../lib/api';
import { AllocationBar, ALLOC } from '../components/AllocationBar';
import { Empty, ErrorState, Skel } from '../components/States';
import { Link } from 'react-router-dom';
import { bps, date, dateTime, sol } from '../lib/format';
import { explorerAddr, explorerTx } from '../config';

const SOURCE: Record<string, string> = { mint_fee: 'Mint fee', secondary_fee: 'Secondary fee', launch_fee: 'Launch fee' };

export default function Revenue() {
  const cur = useQuery('epoch:current', getCurrentEpoch);
  const epochs = useQuery('epochs', getEpochs);
  const totals = useQuery('revenue:totals', getRevenueTotals);
  const events = useQuery('revenue:events', () => getRevenueEvents(25));
  const settings = useQuery('settings', getSettings);
  const wallet = settings.data?.platform_wallet;

  return (
    <div className="container" style={{ paddingBottom: 96 }}>
      <div className="page-head">
        <h1 className="h1">Revenue</h1>
        <p className="lead">Platform fees go to a single public wallet. Each epoch defines how that revenue is split between $PQN buybacks and burns, operating costs and NFT campaigns.</p>
        {wallet && <p className="small mt-16">Platform wallet <a className="link" href={explorerAddr(wallet)} target="_blank" rel="noreferrer"><span className="mono">{wallet}</span></a></p>}
      </div>

      <div className="panel panel-pad">
        {cur.error ? <ErrorState error={cur.error} onRetry={cur.reload} /> : !cur.data ? <Skel h={110} /> : (
          <div className="stack-lg">
            <div className="between"><strong>Current allocation · Epoch {cur.data.epoch}</strong><span className="small muted">Effective since {date(cur.data.effective_from)}</span></div>
            <AllocationBar epoch={cur.data} />
            {cur.data.rationale && <p className="small muted">{cur.data.rationale}</p>}
          </div>
        )}
      </div>

      <div className="mt-32">
        {totals.error ? <ErrorState error={totals.error} /> : (
          <div className="panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            {[
              ['Total revenue', totals.data?.total_sol],
              ['To $PQN buybacks', totals.data?.buyback_sol],
              ['To campaigns', totals.data?.campaign_sol],
              ['To operations', totals.data?.operating_sol],
            ].map(([l, v], i) => (
              <div key={l as string} style={{ padding: 20, borderLeft: i ? '1px solid var(--line)' : undefined }}>
                <div className="stat-label">{l}</div>
                {totals.data ? <div className="stat-value num">{sol(v as number, 2)}<small>SOL</small></div> : <Skel h={30} />}
              </div>
            ))}
          </div>
        )}
        <p className="xs muted mt-8">Each fee is split by the epoch that was in force when it was earned.</p>
      </div>

      <div className="two-col mt-48" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', alignItems: 'start', gap: 40 }}>
        <section>
          <h2 className="h3" style={{ marginBottom: 16 }}>Recent revenue</h2>
          {events.error ? <ErrorState error={events.error} onRetry={events.reload} /> : !events.data ? <Skel h={300} /> : events.data.length === 0 ? <Empty title="No revenue yet" body="Platform fees appear here with their transaction as soon as the first NFT is minted." /> : (
            <div className="panel table-wrap">
              <table className="table num">
                <thead><tr><th>Time</th><th>Source</th><th>Collection</th><th className="r">Amount</th><th className="r">Proof</th></tr></thead>
                <tbody>{events.data.map((e) => (
                  <tr key={e.id}>
                    <td className="muted" style={{ whiteSpace: 'nowrap' }}>{dateTime(e.occurred_at)}</td>
                    <td>{SOURCE[e.source]}</td>
                    <td>{e.pqn_collections ? <Link className="link" to={`/collections/${e.pqn_collections.slug}`}>{e.pqn_collections.name}</Link> : '—'}</td>
                    <td className="r">{sol(e.amount_sol, 4)} SOL</td>
                    <td className="r">{e.tx_signature ? <a className="link" href={explorerTx(e.tx_signature)} target="_blank" rel="noreferrer">Tx</a> : '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
        <section>
          <h2 className="h3" style={{ marginBottom: 16 }}>Epoch history</h2>
          {epochs.error ? <ErrorState error={epochs.error} /> : !epochs.data ? <Skel h={200} /> : (
            <div className="panel">
              {epochs.data.map((e, i) => (
                <div key={e.id} style={{ padding: '16px 20px', borderTop: i ? '1px solid var(--line)' : undefined }} className="stack-sm">
                  <div className="between"><strong className="small">Epoch {e.epoch}</strong><span className="xs muted">from {date(e.effective_from)}</span></div>
                  <div className="alloc-bar" style={{ height: 8, gap: 2 }}>
                    {ALLOC.map((a) => <div key={a.key} style={{ flex: e[a.key], background: a.color, padding: 0 }} />)}
                  </div>
                  <div className="xs muted num">{ALLOC.map((a) => `${a.short} ${bps(e[a.key])}`).join(' · ')}</div>
                  {e.rationale && <p className="xs muted">{e.rationale}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
