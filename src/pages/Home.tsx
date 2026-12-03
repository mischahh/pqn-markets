import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '../lib/useQuery';
import { getBoard, getCurrentEpoch, getFeaturedCampaign, listCollections } from '../lib/api';
import { CampaignCard, CampaignCardSkeleton } from '../components/CampaignCard';
import { CardSkeletons, CollectionCard } from '../components/CollectionCard';
import { Empty, ErrorState, Skel } from '../components/States';
import { AllocationBar } from '../components/AllocationBar';
import { Check, Cross, Shield, Signed } from '../components/Icons';
import { date } from '../lib/format';
import { NightScene } from '../components/NightScene';
import { TowerMark } from '../components/Logo';
import type { Collection } from '../lib/types';

type Tab = 'minting' | 'upcoming' | 'trending';
const TABS: { id: Tab; label: string }[] = [{ id: 'minting', label: 'Minting' }, { id: 'upcoming', label: 'Upcoming' }, { id: 'trending', label: 'Trending' }];

export function selectTab(all: Collection[], tab: Tab) {
  if (tab === 'minting') return all.filter((c) => c.mint_status === 'minting').sort((a, b) => b.minted / b.supply - a.minted / a.supply);
  if (tab === 'upcoming') return all.filter((c) => c.mint_status === 'upcoming').sort((a, b) => +new Date(a.mint_start) - +new Date(b.mint_start));
  return all.filter((c) => c.mints_7d > 0).sort((a, b) => b.mints_7d - a.mints_7d);
}

function useFeatured() {
  const camp = useQuery('campaign:featured', getFeaturedCampaign);
  const board = useQuery(camp.data ? `board:${camp.data.id}` : null, () => getBoard(camp.data!.id));
  return { camp, board };
}

function HeroCampaign() {
  const { camp, board } = useFeatured();
  if (camp.error) return <ErrorState error={camp.error} onRetry={camp.reload} />;
  if (camp.loading || (camp.data && board.loading && !board.data)) return <CampaignCardSkeleton />;
  if (!camp.data) return <Empty title="No campaign yet" body="The first Revival season will appear here." />;
  return <CampaignCard campaign={camp.data} rows={board.data ?? []} limit={3} />;
}

function Collections() {
  const [tab, setTab] = useState<Tab>('minting');
  const q = useQuery('collections', listCollections);
  const items = useMemo(() => (q.data ? selectTab(q.data, tab).slice(0, 4) : []), [q.data, tab]);
  return (
    <section className="section-tight" aria-labelledby="collections-h">
      <div className="container">
        <div className="section-head">
          <div className="stack-sm">
            <h2 id="collections-h" className="h3" style={{ fontSize: 28 }}>Collections</h2>
            <p className="small muted">{tab === 'trending' ? 'Ranked by mints in the last 7 days.' : tab === 'upcoming' ? 'Next to open, soonest first.' : 'Open now, closest to minting out first.'}</p>
          </div>
          <div className="row">
            <div className="tabs" role="tablist" aria-label="Collection filter">
              {TABS.map((t) => <button key={t.id} role="tab" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
            </div>
            <Link to={`/explore?status=${tab === 'trending' ? 'all' : tab}&sort=${tab === 'trending' ? 'trending' : 'default'}`} className="link link-arrow small">View all</Link>
          </div>
        </div>
        <div role="tabpanel">
          {q.error ? <ErrorState error={q.error} onRetry={q.reload} />
            : q.loading ? <CardSkeletons />
            : items.length ? <div className="grid-cards fade-in" key={tab}>{items.map((c) => <CollectionCard key={c.id} c={c} />)}</div>
            : <Empty title={tab === 'minting' ? 'Nothing is minting right now' : tab === 'upcoming' ? 'No upcoming launches' : 'No mint activity in the last 7 days'}
                body="New collections appear here as soon as they are listed."
                action={<Link to="/launch" className="btn btn-secondary btn-sm">Launch a collection</Link>} />}
        </div>
      </div>
    </section>
  );
}

function Revival() {
  const { camp, board } = useFeatured();
  return (
    <section className="dark section" aria-labelledby="revival-h" style={{ position: 'relative', overflow: 'hidden' }}>
      <TowerMark className="revival-tower" />
      <div className="container" style={{ position: 'relative' }}>
        <div className="revival-grid">
          <div className="stack-lg">
            <span className="eyebrow">The NFT Revival</span>
            <h2 id="revival-h" className="h2">Your collection.<br />Part of something bigger.</h2>
            <p className="lead">Eligible collections compete for a shared campaign pool. At the end of the campaign, the pool funds NFT purchases and burns from the winning collection.</p>
            <p className="small muted" style={{ maxWidth: '34em' }}>The pool is never paid to creators. It buys NFTs from the winning collection on the open market and burns them, which reduces supply for every holder.</p>
            <div className="row"><Link to="/revival" className="btn btn-light btn-lg">View the Revival</Link></div>
          </div>
          <div>
            {camp.error ? <ErrorState error={camp.error} /> : camp.loading || !camp.data ? <CampaignCardSkeleton /> : <CampaignCard campaign={camp.data} rows={board.data ?? []} limit={5} />}
          </div>
        </div>
        <div className="revival-flow">
          <div><div className="n num">01</div><div className="h4">Enter</div><p className="small muted mt-8">Signed collections that mint on PQN Markets during the season are entered automatically.</p></div>
          <div><div className="n num">02</div><div className="h4">Compete</div><p className="small muted mt-8">Score = 10 points per new holder + 20 points per SOL of volume during the campaign.</p></div>
          <div><div className="n num">03</div><div className="h4">Revive</div><p className="small muted mt-8">The pool buys NFTs from the winning collection and burns them onchain.</p></div>
        </div>
      </div>
    </section>
  );
}

function Security() {
  return (
    <section className="section" aria-labelledby="security-h">
      <div className="container stack-lg">
        <div className="section-head" style={{ marginBottom: 8 }}>
          <h2 id="security-h" className="h2">Know what’s signed.<br />Know what’s protected.</h2>
          <Link to="/docs#security-model" className="link link-arrow">Read the security model</Link>
        </div>
        <div className="split-2">
          <div className="panel sec-block">
            <span className="badge badge-ok" style={{ justifySelf: 'start' }}><Signed />PQ Signed</span>
            <h3 className="h3">Verify the creator’s signature and the collection’s committed content.</h3>
            <div className="stack-sm">
              <span className="label-sm">What it proves</span>
              <ul>
                <li><Check style={{ color: 'var(--ok-text)' }} />The creator’s wallet authorised an ML-DSA-65 key.</li>
                <li><Check style={{ color: 'var(--ok-text)' }} />That key signed the name, supply, price and artwork you see.</li>
                <li><Check style={{ color: 'var(--ok-text)' }} />Anyone can re-check it in the browser, without trusting us.</li>
              </ul>
            </div>
            <div className="stack-sm">
              <span className="label-sm">What it doesn’t</span>
              <ul><li><Cross style={{ color: 'var(--faint)' }} /><span className="muted">It does not stop a stolen NFT from being transferred.</span></li></ul>
            </div>
          </div>
          <div className="panel sec-block">
            <span className="badge badge-solid" style={{ justifySelf: 'start' }}><Shield />PQ Protected</span>
            <h3 className="h3">Additional transfer protection through enforced post-quantum authorization.</h3>
            <div className="stack-sm">
              <span className="label-sm">What it adds</span>
              <ul>
                <li><Check style={{ color: 'var(--ok-text)' }} />Transfers must carry a valid post-quantum authorization.</li>
                <li><Check style={{ color: 'var(--ok-text)' }} />Enforced by the collection’s transfer program, not by this website.</li>
                <li><Check style={{ color: 'var(--ok-text)' }} />Shown only when the enforcing program is on record.</li>
              </ul>
            </div>
            <div className="stack-sm">
              <span className="label-sm">Requirement</span>
              <ul><li><Minus /><span className="muted">Opt-in per collection. Most collections are signed, not protected.</span></li></ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
const Minus = () => <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="var(--faint)" strokeWidth="1.6" strokeLinecap="round" style={{ marginTop: 4 }}><path d="M4 8h8" /></svg>;

function Revenue() {
  const q = useQuery('epoch:current', getCurrentEpoch);
  return (
    <section className="section" style={{ borderTop: '1px solid var(--line)' }} aria-labelledby="revenue-h">
      <div className="container">
        <div className="two-col" style={{ alignItems: 'end', gap: 48 }}>
          <div className="stack-lg">
            <h2 id="revenue-h" className="h2">Platform revenue.<br />Visible onchain.</h2>
            <p className="lead">Every platform fee lands in one public wallet. Each epoch sets how that revenue is split between three uses.</p>
          </div>
          <div className="stack">
            <div className="stack-sm small">
              <div><strong>$PQN buybacks and burns.</strong> <span className="muted">Revenue buys $PQN on the market and burns it.</span></div>
              <div><strong>Operating costs.</strong> <span className="muted">Audits, infrastructure and the team that runs them.</span></div>
              <div><strong>NFT campaign funding.</strong> <span className="muted">Flows into the current Revival pool.</span></div>
            </div>
          </div>
        </div>
        <div className="panel panel-pad mt-48">
          {q.error ? <ErrorState error={q.error} onRetry={q.reload} /> : !q.data ? <div className="stack"><Skel h={44} /><Skel h={40} /></div> : (
            <div className="stack-lg">
              <div className="between">
                <span className="small"><strong>Current allocation</strong> <span className="muted">· Epoch {q.data.epoch}, since {date(q.data.effective_from)}</span></span>
                <Link to="/revenue" className="link link-arrow small">Explore revenue</Link>
              </div>
              <AllocationBar epoch={q.data} />
              <p className="xs muted">The split is set per epoch and changes over time. It is not a fixed promise.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <section className="hero">
        <NightScene />
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">Post-Quantum NFT Launchpad</span>
            <h1 className="display">Mint NFTs that<br />survive <span style={{ whiteSpace: 'nowrap' }}>Q‑Day.</span></h1>
            <p className="lead">Launch NFT collections on Solana with verifiable provenance. Join community campaigns funded by platform revenue.</p>
            <div className="hero-actions">
              <Link to="/launch" className="btn btn-primary btn-lg">Launch a collection</Link>
              <Link to="/explore" className="btn btn-secondary btn-lg">Explore collections</Link>
            </div>
          </div>
          <HeroCampaign />
        </div>
      </section>
            <Collections />
      <Revival />
      <Security />
      <Revenue />
      <section className="section-tight" style={{ borderTop: '1px solid var(--line)' }}>
        <div className="container closing">
          <h2 className="h2">Launch your next<br />collection.</h2>
          <Link to="/launch" className="btn btn-primary btn-lg">Launch a collection</Link>
        </div>
      </section>
    </>
  );
}
