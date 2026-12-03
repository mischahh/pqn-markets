import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '../lib/useQuery';
import { getSignedRecord, listCollections } from '../lib/api';
import { verifyRecord, type Check as VCheck } from '../lib/verify';
import { Check, Cross, Minus, Shield } from '../components/Icons';
import { Alert, Empty, ErrorState, Skel } from '../components/States';
import { Artwork } from '../components/Artwork';
import { dateTime, shortAddr } from '../lib/format';
import { explorerAddr } from '../config';

function StepRow({ c }: { c: VCheck }) {
  return (
    <div className={`verify-step ${c.state === 'pass' ? 'vs-ok' : c.state === 'fail' ? 'vs-fail' : ''}`}>
      <span className="vs-icon">{c.state === 'pass' ? <Check /> : c.state === 'fail' ? <Cross /> : <Minus />}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 500 }}>{c.title}</div>
        <div className="small muted" style={{ overflowWrap: 'anywhere', marginTop: 2 }}>{c.detail}</div>
      </div>
      {c.ms != null && <span className="xs faint num">{c.ms.toFixed(1)} ms</span>}
    </div>
  );
}

export default function Verify() {
  const [params, setParams] = useSearchParams();
  const slug = params.get('c') ?? '';
  const cols = useQuery('collections', listCollections);
  const rec = useQuery(slug ? `signed:${slug}` : null, () => getSignedRecord(slug));
  const [result, setResult] = useState<ReturnType<typeof verifyRecord> | null>(null);
  const [running, setRunning] = useState(false);
  const col = cols.data?.find((c) => c.slug === slug);

  useEffect(() => {
    setResult(null);
    if (!rec.data) return;
    setRunning(true);
    const t = setTimeout(() => { setResult(verifyRecord(rec.data!)); setRunning(false); }, 30);
    return () => clearTimeout(t);
  }, [rec.data]);

  const options = useMemo(() => (cols.data ?? []).slice().sort((a, b) => a.name.localeCompare(b.name)), [cols.data]);

  return (
    <div className="container" style={{ paddingBottom: 96 }}>
      <div className="page-head">
        <h1 className="h1">Verify</h1>
        <p className="lead">Re-check a collection’s post-quantum signature yourself. Every step below runs in your browser using open-source cryptography. Nothing relies on our servers saying “verified”.</p>
      </div>
      <div className="two-col" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', alignItems: 'start', gap: 40 }}>
        <div className="stack-lg">
          <label className="field">
            <span className="label">Collection</span>
            <select className="select" value={slug} onChange={(e) => setParams(e.target.value ? { c: e.target.value } : {}, { replace: true })}>
              <option value="">Choose a collection…</option>
              {options.map((c) => <option key={c.slug} value={c.slug}>{c.name}{c.is_signed ? '' : ' (not signed)'}</option>)}
            </select>
          </label>
          {cols.error && <ErrorState error={cols.error} onRetry={cols.reload} />}
          {!slug ? <Empty title="Pick a collection to verify" body="You’ll see each check, the time it took and exactly what was signed." />
            : rec.error ? <ErrorState error={rec.error} onRetry={rec.reload} />
            : rec.loading || running ? <div className="panel panel-pad stack"><Skel h={40} /><Skel h={40} /><Skel h={40} /><Skel h={40} /></div>
            : !rec.data ? <Empty title="Collection not found" />
            : result && (
              <div className="stack fade-in">
                {result.ok
                  ? <Alert kind="ok"><strong>All checks passed.</strong> This collection is PQ Signed: its creator wallet authorised the key that signed the content you see listed.</Alert>
                  : <Alert kind={result.checks.length === 1 ? 'info' : 'err'}>{result.checks.length === 1 ? 'This collection has no post-quantum signature. Provenance cannot be verified.' : <><strong>Verification failed.</strong> Do not rely on the PQ Signed status for this collection.</>}</Alert>}
                <div className="panel verify-steps">{result.checks.map((c) => <StepRow key={c.id} c={c} />)}</div>
                {result.fields.length > 0 && (
                  <div className="panel">
                    <div className="panel-head"><strong className="small">Committed content vs. current listing</strong></div>
                    <div className="table-wrap">
                      <table className="table compare-table">
                        <thead><tr><th>Field</th><th>Signed value</th><th className="r">Match</th></tr></thead>
                        <tbody>{result.fields.map((f) => (
                          <tr key={f.field}><td>{f.field}</td><td className="mono xs" style={{ maxWidth: 320 }}>{f.committed.length > 90 ? f.committed.slice(0, 90) + '…' : f.committed}</td><td className="r">{f.ok ? <span className="badge badge-ok">Match</span> : <span className="badge badge-warn">Differs</span>}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
        </div>
        <aside className="stack">
          {col && (
            <div className="panel" style={{ overflow: 'hidden' }}>
              <div style={{ aspectRatio: '16/9' }}><Artwork style={col.art_style} seed={col.art_seed} palette={col.art_palette} coverUrl={col.cover_url} title={col.name} /></div>
              <div className="panel-pad stack-sm">
                <Link to={`/collections/${col.slug}`} className="h4">{col.name}</Link>
                {rec.data?.signed_at && <span className="small muted">Signed {dateTime(rec.data.signed_at)}</span>}
                <span className="small">Creator wallet <a className="link" href={explorerAddr(col.creator_wallet)} target="_blank" rel="noreferrer"><span className="mono">{shortAddr(col.creator_wallet, 6)}</span></a></span>
              </div>
            </div>
          )}
          <div className="panel panel-pad stack-sm">
            <strong className="small">What gets checked</strong>
            <ol className="small muted" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
              <li>The SHA-256 content root is recomputed from the signed content.</li>
              <li>The ML-DSA-65 public key matches its fingerprint.</li>
              <li>The ML-DSA-65 signature verifies over that content root (FIPS 204).</li>
              <li>The creator’s Solana wallet signed a message binding that key.</li>
              <li>The listing on PQN Markets still matches what was signed.</li>
            </ol>
          </div>
          {rec.data && (
            <div className="panel panel-pad stack-sm">
              <span className="row small" style={{ gap: 8 }}><Shield /><strong>Transfer protection</strong></span>
              <p className="small muted">{rec.data.protection_program ? <>Enforced by program <span className="mono">{shortAddr(rec.data.protection_program, 6)}</span> since {dateTime(rec.data.protection_enforced_at)}.</> : 'Not enrolled. A valid signature proves provenance but does not stop transfers.'}</p>
            </div>
          )}
          <Link to="/docs#security-model" className="link link-arrow small">Read the security model</Link>
        </aside>
      </div>
    </div>
  );
}
