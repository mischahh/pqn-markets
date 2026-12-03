import { Link } from 'react-router-dom';
import { useQuery } from '../lib/useQuery';
import { listCollections } from '../lib/api';
import { CardSkeletons, CollectionCard } from '../components/CollectionCard';
import { Empty, ErrorState } from '../components/States';
import { Check, Cross, Shield, Signed } from '../components/Icons';

export default function Protect() {
  const q = useQuery('collections', listCollections);
  const items = (q.data ?? []).filter((c) => c.is_protected);
  return (
    <div className="container" style={{ paddingBottom: 96 }}>
      <div className="page-head">
        <span className="badge badge-solid"><Shield />PQ Protected</span>
        <h1 className="h1 mt-16">Protection you can’t<br />get from a signature.</h1>
        <p className="lead">PQ Protected collections require a valid post-quantum authorization for every transfer. The rule is enforced by the collection’s onchain transfer program, so it holds on any marketplace.</p>
      </div>

      <div className="panel table-wrap">
        <table className="table">
          <thead><tr><th></th><th><span className="row" style={{ gap: 8 }}><Signed />PQ Signed</span></th><th><span className="row" style={{ gap: 8 }}><Shield />PQ Protected</span></th></tr></thead>
          <tbody>
            {[
              ['Proves who created the collection', true, true],
              ['Proves the listed content is what was signed', true, true],
              ['Verifiable by anyone in the browser', true, true],
              ['Blocks transfers without post-quantum authorization', false, true],
              ['Requires an enforcing transfer program', false, true],
            ].map(([l, a, b]) => (
              <tr key={l as string}><td>{l}</td>
                <td>{a ? <Check style={{ color: 'var(--ok-text)' }} /> : <Cross style={{ color: 'var(--faint)' }} />}</td>
                <td>{b ? <Check style={{ color: 'var(--ok-text)' }} /> : <Cross style={{ color: 'var(--faint)' }} />}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="three-col mt-48">
        <div className="stack-sm"><span className="xs muted num">01</span><strong>Holders register a key</strong><p className="small muted">Each holder links an ML-DSA-65 key to their wallet with a signed message.</p></div>
        <div className="stack-sm"><span className="xs muted num">02</span><strong>Transfers carry authorization</strong><p className="small muted">A transfer includes a post-quantum signature over the transfer details.</p></div>
        <div className="stack-sm"><span className="xs muted num">03</span><strong>The program enforces it</strong><p className="small muted">The collection’s transfer program rejects any transfer without a valid authorization.</p></div>
      </div>

      <section className="mt-48">
        <div className="between" style={{ marginBottom: 20 }}><h2 className="h3">Protected collections</h2><Link to="/explore?security=protected" className="link link-arrow small">View in Explore</Link></div>
        {q.error ? <ErrorState error={q.error} onRetry={q.reload} /> : q.loading ? <CardSkeletons n={4} /> : items.length ? (
          <div className="grid-cards">{items.map((c) => <CollectionCard key={c.id} c={c} />)}</div>
        ) : <Empty title="No protected collections yet" body="Protection is enabled per collection by its creator." action={<Link to="/launch" className="btn btn-secondary btn-sm">Launch a collection</Link>} />}
      </section>
      <p className="small muted mt-48">The status is shown only when the enforcing program and its start date are on record. <Link className="link" to="/docs#pq-protected">Technical details</Link></p>
    </div>
  );
}
