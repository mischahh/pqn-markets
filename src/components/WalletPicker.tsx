import { useEffect, useRef } from 'react';
import { useWallet, WALLETS } from '../lib/wallet';
import { Close, External } from './Icons';

export function WalletPicker() {
  const w = useWallet();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!w.pickerOpen) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') w.closePicker(); };
    document.addEventListener('keydown', k);
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    return () => document.removeEventListener('keydown', k);
  }, [w.pickerOpen, w]);
  if (!w.pickerOpen) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(23,25,23,.32)', zIndex: 60, display: 'grid', placeItems: 'center', padding: 16 }} onMouseDown={(e) => { if (e.target === e.currentTarget) w.closePicker(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="wp-title" className="panel fade-in" style={{ width: '100%', maxWidth: 400, boxShadow: 'var(--shadow-float)' }}>
        <div className="panel-head">
          <h2 id="wp-title" className="h4">Connect a wallet</h2>
          <button className="btn btn-ghost btn-sm" onClick={w.closePicker} aria-label="Close"><Close width={16} height={16} /></button>
        </div>
        <div style={{ padding: 8 }}>
          {WALLETS.map((o) => {
            const installed = w.available.some((a) => a.id === o.id);
            return installed ? (
              <button key={o.id} className="menu-item" style={{ gridTemplateColumns: '1fr auto', alignItems: 'center' }} onClick={() => w.connect(o.id)} disabled={w.connecting}>
                <strong>{o.name}</strong><span className="badge badge-ok">Detected</span>
              </button>
            ) : (
              <a key={o.id} className="menu-item" style={{ gridTemplateColumns: '1fr auto', alignItems: 'center' }} href={o.install} target="_blank" rel="noreferrer">
                <strong>{o.name}</strong><span className="row xs">Install <External width={12} height={12} /></span>
              </a>
            );
          })}
        </div>
        <div style={{ padding: '12px 20px 20px', display: 'grid', gap: 10 }}>
          {w.error && <div className="alert alert-err"><span /> <div>{w.error}</div></div>}
          <p className="xs muted">This preview runs on Solana Devnet. Switch your wallet to Devnet before minting. Devnet SOL has no value.</p>
        </div>
      </div>
    </div>
  );
}
