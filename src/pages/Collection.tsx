import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, invalidate } from '../lib/useQuery';
import { getBoard, getCollection, getSettings, invokeFunction, listCampaigns } from '../lib/api';
import { Artwork } from '../components/Artwork';
import { DemoBadge, MintBadge, SecurityBadges } from '../components/Badges';
import { Alert, Empty, ErrorState, Skel } from '../components/States';
import { Countdown } from '../components/Countdown';
import { External, Shield, Signed } from '../components/Icons';
import { date, dateTime, int, progress, shortAddr, sol } from '../lib/format';
import { explorerAddr, explorerTx } from '../config';
import { useWallet } from '../lib/wallet';
import { mintNfts, MAX_PER_TX } from '../lib/mint';
import type { Collection } from '../lib/types';

const NETWORK_FEE = 0.003; // NFT account rent + signature fees, per NFT (approx.)

function CopyText({ text, short = 6 }: { text: string; short?: number }) {
  const [done, setDone] = useState(false);
  return (
    <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
      <span className="mono" title={text}>{shortAddr(text, short)}</span>
      <button className="copy-btn" onClick={() => { navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1200); }} aria-label="Copy">{done ? 'Copied' : 'Copy'}</button>
    </span>
  );
}

type Phase = 'idle' | 'paying' | 'confirming' | 'done' | 'error';

function MintPanel({ c, onMinted }: { c: Collection; onMinted: () => void }) {
  const w = useWallet();
  const settings = useQuery('settings', getSettings);
  const remainingSupply = c.supply - c.minted;
  const max = Math.max(1, Math.min(c.per_wallet_limit, remainingSupply, MAX_PER_TX));
  const [qty, setQty] = useState(1);
  const [phase, setPhase] = useState<Phase>('idle');
  const [err, setErr] = useState<string | null>(null);
  const [sig, setSig] = useState<string | null>(null);
  const [assets, setAssets] = useState<string[]>([]);
  const feeBps = Number(settings.data?.platform_fee_bps ?? 250);
  const subtotal = c.mint_price_sol * qty;
  const fee = Math.floor(Math.round(c.mint_price_sol * 1e9) * qty * feeBps / 10000) / 1e9;
  const total = subtotal + fee + NETWORK_FEE * qty;
  const p = progress(c.minted, c.supply);
  const busy = phase === 'paying' || phase === 'confirming';

  async function mint() {
    if (!w.address) { w.openPicker(); return; }
    const provider = w.provider();
    if (!provider || !settings.data?.platform_wallet) { setErr('Wallet or platform settings unavailable. Reload and try again.'); setPhase('error'); return; }
    setErr(null); setSig(null); setPhase('paying');
    try {
      const fresh = await getCollection(c.slug);
      const { signature, assets: created } = await mintNfts({
        provider, wallet: w.address, treasury: c.treasury_wallet, platform: settings.data.platform_wallet,
        priceLamports: Math.round(c.mint_price_sol * 1e9) * qty, feeLamports: Math.round(fee * 1e9),
        slug: c.slug, name: c.name, startNumber: (fresh?.minted ?? c.minted) + 1, quantity: qty,
      });
      setSig(signature); setAssets(created); setPhase('confirming');
      await invokeFunction('pqn-confirm-mint', { slug: c.slug, quantity: qty, signature, wallet: w.address, assets: created });
      setPhase('done');
      invalidate('collections'); invalidate('board:'); invalidate('campaign');
      onMinted();
    } catch (e: any) {
      const m = String(e?.message || e);
      setErr(/reject|declin|cancel/i.test(m) ? 'You declined the transaction in your wallet. Nothing was charged.' : m);
      setPhase('error');
    }
  }

  return (
    <div className="panel mint-panel" id="mint">
      <div className="between">
        <MintBadge status={c.mint_status} />
        {c.mint_status === 'upcoming' && <span className="small muted">Opens in <Countdown to={c.mint_start} compact /></span>}
      </div>
      <div>
        <div className="stat-label">Mint price</div>
        <div className="stat-value num" style={{ fontSize: 34 }}>{sol(c.mint_price_sol)}<small>SOL</small></div>
      </div>
      <div className="stack-sm">
        <div className="between small num"><span>{int(c.minted)} of {int(c.supply)} minted</span><span className="muted">{Math.round(p * 100)}%</span></div>
        <div className="progress lg accent"><span style={{ width: `${p * 100}%` }} /></div>
      </div>

      {c.mint_status === 'minting' && c.review_status === 'listed' ? (
        <>
          <div className="between">
            <span className="label">Quantity</span>
            <div className="stepper">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1 || busy} aria-label="Decrease quantity">−</button>
              <output className="num" aria-live="polite">{qty}</output>
              <button onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max || busy} aria-label="Increase quantity">+</button>
            </div>
          </div>
          <div className="cost num">
            <div><span className="muted">{qty} × {sol(c.mint_price_sol)} SOL</span><span>{sol(subtotal, 4)} SOL</span></div>
            <div><span className="muted">Platform fee ({feeBps / 100}%)</span><span>{sol(fee, 4)} SOL</span></div>
            <div><span className="muted">NFT account and network fee (est.)</span><span>~{sol(NETWORK_FEE * qty, 4)} SOL</span></div>
            <div className="total"><span>Total</span><span>{sol(total, 4)} SOL</span></div>
          </div>
          <button className="btn btn-primary btn-lg btn-block" onClick={mint} disabled={busy}>
            {busy && <span className="spinner" />}
            {!w.address ? 'Connect wallet to mint' : phase === 'paying' ? 'Confirm in your wallet…' : phase === 'confirming' ? 'Confirming on Devnet…' : `Mint ${qty}`}
          </button>
          <div aria-live="polite">
            {phase === 'done' && sig && <Alert kind="ok">Minted {qty} NFT{qty > 1 ? 's' : ''} from {c.name} to your wallet. {assets.map((a, i) => <span key={a}><a href={explorerAddr(a)} target="_blank" rel="noreferrer">NFT {i + 1}</a> · </span>)}<a href={explorerTx(sig)} target="_blank" rel="noreferrer">Transaction</a></Alert>}
            {phase === 'confirming' && sig && <Alert>Payment sent. Recording your mint… <a href={explorerTx(sig)} target="_blank" rel="noreferrer">Transaction</a></Alert>}
            {phase === 'error' && err && <Alert kind="err">{err}{sig && <> <a href={explorerTx(sig)} target="_blank" rel="noreferrer">Transaction</a></>}</Alert>}
          </div>
          <p className="xs muted">Up to {MAX_PER_TX} per transaction, {c.per_wallet_limit} per wallet. Each NFT is a Metaplex Core asset sent to your wallet on Solana Devnet. In Phantom, turn on Testnet mode to see it.</p>
        </>
      ) : c.review_status === 'pending' ? (
        <Alert kind="warn">This collection is waiting for review. Minting opens once it is listed.</Alert>
      ) : c.mint_status === 'upcoming' ? (
        <div className="stack-sm"><div className="small">Mint opens {dateTime(c.mint_start)}.</div><button className="btn btn-secondary btn-block" disabled>Not open yet</button></div>
      ) : (
        <div className="stack-sm"><div className="small muted">{c.mint_status === 'sold_out' ? 'All NFTs in this collection have been minted.' : `Minting closed on ${date(c.mint_end)}.`}</div></div>
      )}
    </div>
  );
}

function Proofs({ c }: { c: Collection }) {
  return (
    <div className="stack">
      <div className="panel">
        <div className="panel-head">
          <span className="row" style={{ gap: 10 }}><Signed /><strong>PQ Signed</strong></span>
          {c.is_signed ? <span className="badge badge-ok">Signature on record</span> : <span className="badge">Not signed</span>}
        </div>
        <div style={{ padding: '8px 20px 16px' }}>
          {c.is_signed ? (
            <dl style={{ margin: 0 }}>
              <div className="proof-row"><dt>Scheme</dt><dd>{c.pq_scheme} over a SHA-256 content root</dd></div>
              <div className="proof-row"><dt>Content root</dt><dd><CopyText text={c.content_root!} short={10} /></dd></div>
              <div className="proof-row"><dt>Key fingerprint</dt><dd><CopyText text={c.pq_key_fingerprint!} short={10} /></dd></div>
              <div className="proof-row"><dt>Bound to wallet</dt><dd><a className="link" href={explorerAddr(c.creator_wallet)} target="_blank" rel="noreferrer"><span className="mono">{shortAddr(c.creator_wallet, 6)}</span></a></dd></div>
              <div className="proof-row"><dt>Signed</dt><dd>{dateTime(c.signed_at)}</dd></div>
              <div className="proof-row"><dt>Check it yourself</dt><dd><Link to={`/verify?c=${c.slug}`} className="link link-arrow">Verify in your browser</Link></dd></div>
            </dl>
          ) : <p className="small muted" style={{ paddingTop: 8 }}>The creator has not published a post-quantum signature for this collection. Its content and creator cannot be verified here.</p>}
        </div>
      </div>
      <div className="panel">
        <div className="panel-head">
          <span className="row" style={{ gap: 10 }}><Shield /><strong>PQ Protected</strong></span>
          {c.is_protected ? <span className="badge badge-solid">Enforced</span> : <span className="badge">Not enrolled</span>}
        </div>
        <div style={{ padding: '8px 20px 16px' }}>
          {c.is_protected ? (
            <dl style={{ margin: 0 }}>
              <div className="proof-row"><dt>Transfer program</dt><dd><a className="link" href={explorerAddr(c.protection_program!)} target="_blank" rel="noreferrer"><span className="mono">{shortAddr(c.protection_program, 6)}</span></a></dd></div>
              <div className="proof-row"><dt>Enforced since</dt><dd>{dateTime(c.protection_enforced_at)}</dd></div>
            </dl>
          ) : <p className="small muted" style={{ paddingTop: 8 }}>Transfers of this collection are secured by standard Solana signatures only.{c.is_signed ? ' A PQ signature proves provenance, it does not prevent transfers.' : ''} <Link className="link" to="/protect">About PQ Protected</Link></p>}
        </div>
      </div>
    </div>
  );
}

function CampaignBlock({ c }: { c: Collection }) {
  const camps = useQuery('campaigns', listCampaigns);
  const active = camps.data?.find((k) => k.id === c.active_campaign_id);
  const board = useQuery(active ? `board:${active.id}` : null, () => getBoard(active!.id));
  const row = board.data?.find((r) => r.collection_id === c.id);
  if (!c.active_campaign_id) return (
    <div className="panel panel-pad"><div className="between"><strong>The NFT Revival</strong><span className="badge">Not entered</span></div><p className="small muted mt-8">This collection is not part of the current campaign.</p></div>
  );
  return (
    <div className="panel panel-pad stack">
      <div className="between"><strong>{active?.name ?? 'The NFT Revival'}</strong><span className="badge badge-ok">Entered</span></div>
      {row ? (
        <div className="three-col" style={{ gap: 16 }}>
          <div><div className="stat-label">Rank</div><div className="stat-value num">#{row.rank}<small>of {board.data!.length}</small></div></div>
          <div><div className="stat-label">Score</div><div className="stat-value num">{int(row.score)}</div></div>
          <div><div className="stat-label">New holders</div><div className="stat-value num">{int(row.new_holders)}</div></div>
        </div>
      ) : <Skel h={48} />}
      <p className="small muted">If this collection wins, the campaign pool buys its NFTs on the market and burns them. <Link className="link" to="/revival">How the Revival works</Link></p>
    </div>
  );
}

export default function CollectionPage() {
  const { slug = '' } = useParams();
  const q = useQuery(`collection:${slug}`, () => getCollection(slug));
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelVisible, setPanelVisible] = useState(true);
  useEffect(() => {
    const el = panelRef.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setPanelVisible(e.isIntersecting), { rootMargin: '0px 0px -80px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [q.data]);
  const c = q.data;
  const samples = useMemo(() => (c ? Array.from({ length: 6 }, (_, i) => c.art_seed * 31 + i + 1) : []), [c]);
  useEffect(() => { if (c) document.title = `${c.name} — PQN Markets`; return () => { document.title = 'PQN Markets — The Post-Quantum NFT Launchpad'; }; }, [c]);

  if (q.error) return <div className="container section-tight"><ErrorState error={q.error} onRetry={q.reload} /></div>;
  if (q.loading) return (
    <div className="container"><div className="col-layout" style={{ paddingTop: 48 }}><div className="stack"><Skel h={520} r={12} /><Skel h={32} w="50%" /></div><Skel h={420} r={12} /></div></div>
  );
  if (!c) return <div className="container section-tight"><Empty title="Collection not found" body="It may have been removed or the link is wrong." action={<Link className="btn btn-secondary btn-sm" to="/explore">Explore collections</Link>} /></div>;
  const showBar = c.mint_status === 'minting' && c.review_status === 'listed' && !panelVisible;

  return (
    <div className={`container ${showBar ? 'has-mint-bar' : ''}`}>
      <div className="page-head" style={{ paddingBottom: 24 }}>
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/explore">Explore</Link><span aria-hidden>/</span><span>{c.name}</span></nav>
        <div className="col-title">
          <div className="row"><MintBadge status={c.mint_status} /><SecurityBadges c={c} />{c.is_demo && <DemoBadge />}</div>
          <h1 className="h1">{c.name}</h1>
          <p className="muted">by <strong style={{ color: 'var(--text)', fontWeight: 500 }}>{c.creator_name}</strong> · <span className="mono">{shortAddr(c.creator_wallet)}</span> · {c.symbol}</p>
        </div>
      </div>
      {c.review_status === 'pending' && <div style={{ marginBottom: 24 }}><Alert kind="warn">Pending review. This page is reachable by link, but the collection is not listed in Explore yet.</Alert></div>}
      <div className="col-layout">
        <div className="col-main">
          <div className="stack">
            <div className="col-hero-art"><Artwork style={c.art_style} seed={c.art_seed} palette={c.art_palette} coverUrl={c.cover_url} title={c.name} /></div>
            {!c.cover_url && <div className="col-strip" aria-label="Sample items">{samples.map((s) => <div key={s}><Artwork style={c.art_style} seed={s} palette={c.art_palette} /></div>)}</div>}
          </div>
          <div className="col-aside-mobile" ref={panelRef}><div className="mobile-only-mint"><MintPanel c={c} onMinted={q.reload} /></div></div>
          <section>
            <h2 className="block-title">About</h2>
            <p style={{ fontSize: 18, lineHeight: 1.6, maxWidth: '38em' }}>{c.description || 'No description provided.'}</p>
            {(c.website_url || c.x_url || c.discord_url) && (
              <div className="col-links mt-24">
                {c.website_url && <a className="btn btn-secondary btn-sm" href={c.website_url} target="_blank" rel="noreferrer">Website <External width={13} height={13} /></a>}
                {c.x_url && <a className="btn btn-secondary btn-sm" href={c.x_url} target="_blank" rel="noreferrer">X <External width={13} height={13} /></a>}
                {c.discord_url && <a className="btn btn-secondary btn-sm" href={c.discord_url} target="_blank" rel="noreferrer">Discord <External width={13} height={13} /></a>}
              </div>
            )}
          </section>
          <section>
            <h2 className="block-title">Details</h2>
            <div className="panel panel-pad">
              <dl className="kv num">
                <dt>Supply</dt><dd>{int(c.supply)}</dd>
                <dt>Minted</dt><dd>{int(c.minted)}</dd>
                <dt>Mint price</dt><dd>{sol(c.mint_price_sol)} SOL</dd>
                <dt>Limit per wallet</dt><dd>{c.per_wallet_limit}</dd>
                <dt>Mint opens</dt><dd>{dateTime(c.mint_start)}</dd>
                {c.mint_end && <><dt>Mint closes</dt><dd>{dateTime(c.mint_end)}</dd></>}
                <dt>Treasury</dt><dd><a className="link" href={explorerAddr(c.treasury_wallet)} target="_blank" rel="noreferrer"><span className="mono">{shortAddr(c.treasury_wallet, 6)}</span></a></dd>
                <dt>Traits</dt><dd>{c.traits?.length ? c.traits.map((t) => t.type).join(', ') : '—'}</dd>
              </dl>
            </div>
          </section>
          <section>
            <h2 className="block-title">Security</h2>
            <Proofs c={c} />
          </section>
          <section>
            <h2 className="block-title">Campaign</h2>
            <CampaignBlock c={c} />
          </section>
        </div>
        <aside className="col-aside desktop-only-mint"><MintPanel c={c} onMinted={q.reload} /></aside>
      </div>
      {showBar && (
        <div className="mobile-mint-bar show">
          <div><div className="small muted">{c.name}</div><strong className="num">{sol(c.mint_price_sol)} SOL</strong></div>
          <a href="#mint" className="btn btn-primary" onClick={(e) => { e.preventDefault(); panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Mint</a>
        </div>
      )}
    </div>
  );
}
