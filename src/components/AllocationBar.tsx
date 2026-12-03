import type { Epoch } from '../lib/types';
import { bps } from '../lib/format';

export const ALLOC = [
  { key: 'buyback_bps', label: '$PQN buybacks and burns', short: 'Buybacks', color: '#C9D4E3', ink: '#0B1520' },
  { key: 'campaign_bps', label: 'NFT campaign funding', short: 'Campaigns', color: '#5D7896', ink: '#F2F5F9' },
  { key: 'operating_bps', label: 'Operating costs', short: 'Operations', color: '#26374A', ink: '#C3CDD9' },
] as const;

export function AllocationBar({ epoch, dark = false }: { epoch: Epoch; dark?: boolean }) {
  return (
    <div className="alloc">
      <div className="alloc-bar" role="img" aria-label={ALLOC.map((a) => `${a.label} ${bps(epoch[a.key])}`).join(', ')}>
        {ALLOC.map((a) => epoch[a.key] > 0 && (
          <div key={a.key} style={{ flex: epoch[a.key], background: a.color, color: a.ink }}>
            <span className="num">{bps(epoch[a.key])}</span>
          </div>
        ))}
      </div>
      <div className="alloc-legend">
        {ALLOC.map((a) => (
          <div key={a.key}>
            <span className="small"><span className="sw" style={{ background: a.color, border: a.key === 'operating_bps' ? '1px solid #3A4D63' : undefined }} />{a.label}</span>
            <strong className="num">{bps(epoch[a.key])}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
