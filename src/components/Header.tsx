import { useEffect, useRef, useState } from 'react';
import { TowerMark } from './Logo';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Chevron, Close, Menu, WalletIcon } from './Icons';
import { useWallet } from '../lib/wallet';
import { shortAddr } from '../lib/format';

const PRIMARY = [
  { to: '/explore', label: 'Explore' },
  { to: '/revival', label: 'Revival' },
  { to: '/launch', label: 'Launch' },
];
const MORE = [
  { to: '/verify', label: 'Verify', desc: 'Check a collection’s signature in your browser' },
  { to: '/protect', label: 'Protect', desc: 'Enforced post-quantum transfer authorization' },
  { to: '/revenue', label: 'Revenue', desc: 'Where platform revenue goes, epoch by epoch' },
  { to: '/docs', label: 'Docs', desc: 'Security model, campaign rules and more' },
];

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onOut(); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onOut(); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [ref, onOut, active]);
}

export function WalletButton({ compact = false }: { compact?: boolean }) {
  const w = useWallet();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false), open);
  if (!w.address) {
    return compact
      ? <button className="btn btn-secondary btn-sm wallet-icon" onClick={w.openPicker} aria-label="Connect wallet"><WalletIcon /></button>
      : <button className="btn btn-dark btn-sm wallet-full" onClick={w.openPicker}>{w.connecting ? <span className="spinner" /> : null}Connect Wallet</button>;
  }
  return (
    <div className={`dropdown ${compact ? 'wallet-icon' : 'wallet-full'}`} ref={ref}>
      <button className="btn btn-secondary btn-sm wallet-btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <span className="dot" /><span className="addr">{shortAddr(w.address)}</span>
      </button>
      {open && (
        <div className="menu-pop right" role="menu">
          <div style={{ padding: '10px 12px' }}>
            <div className="xs muted">{w.walletName} · Devnet</div>
            <div className="mono xs" style={{ marginTop: 4 }}>{w.address}</div>
          </div>
          <button className="menu-item" role="menuitem" onClick={() => { navigator.clipboard?.writeText(w.address!); setOpen(false); }}><strong>Copy address</strong></button>
          <button className="menu-item" role="menuitem" onClick={() => { w.disconnect(); setOpen(false); }}><strong>Disconnect</strong></button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  useClickOutside(moreRef, () => setMoreOpen(false), moreOpen);
  useEffect(() => { setMoreOpen(false); setMobile(false); }, [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { document.body.style.overflow = mobile ? 'hidden' : ''; }, [mobile]);
  const moreActive = MORE.some((m) => loc.pathname.startsWith(m.to));

  return (
    <>
      <div className="notice-bar">
        <div className="container"><span className="dot" />Preview on Solana Devnet.<span className="notice-extra"> Listings marked Demo are sample data.</span> <Link to="/docs#devnet-preview">Learn more</Link></div>
      </div>
      <header className={`site-header ${scrolled || mobile ? 'scrolled' : ''}`}>
        <div className="container">
          <Link to="/" className="wordmark" aria-label="PQN Markets home"><TowerMark className="wordmark-icon" /><b>PQN</b><span>Markets</span></Link>
          <nav className="main-nav" aria-label="Main">
            {PRIMARY.map((n) => <NavLink key={n.to} to={n.to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>{n.label}</NavLink>)}
            <div className="dropdown" ref={moreRef}>
              <button className={`nav-link ${moreActive ? 'active' : ''}`} aria-expanded={moreOpen} aria-haspopup="menu" onClick={() => setMoreOpen((o) => !o)}>
                More <Chevron className="chev" />
              </button>
              {moreOpen && (
                <div className="menu-pop" role="menu">
                  {MORE.map((m) => (
                    <Link key={m.to} to={m.to} className="menu-item" role="menuitem"><strong>{m.label}</strong><span>{m.desc}</span></Link>
                  ))}
                </div>
              )}
            </div>
          </nav>
          <div className="nav-right">
            <WalletButton />
            <WalletButton compact />
            <button className="btn btn-ghost burger" aria-label={mobile ? 'Close menu' : 'Open menu'} aria-expanded={mobile} onClick={() => setMobile((m) => !m)}>
              {mobile ? <Close /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {mobile && (
        <div className="mobile-menu" role="dialog" aria-label="Menu">
          <div className="container">
            <nav aria-label="Mobile">
              {PRIMARY.map((n) => <Link key={n.to} to={n.to}>{n.label}</Link>)}
              <div className="eyebrow group-label">More</div>
              {MORE.map((m) => <Link key={m.to} to={m.to}><span>{m.label}</span><small>{m.desc}</small></Link>)}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
