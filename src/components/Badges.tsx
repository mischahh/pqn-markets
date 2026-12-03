import type { Collection, MintStatus } from '../lib/types';
import { Shield, Signed } from './Icons';

const MINT_LABEL: Record<MintStatus, string> = { minting: 'Minting', upcoming: 'Upcoming', sold_out: 'Sold out', ended: 'Ended' };

export function MintBadge({ status }: { status: MintStatus }) {
  const cls = status === 'minting' ? 'badge badge-ok badge-live' : 'badge';
  return <span className={cls}>{MINT_LABEL[status]}</span>;
}

/** Shows only what is proven. A signature is never presented as theft protection. */
export function SecurityBadges({ c, showUnsigned = true }: { c: Pick<Collection, 'is_signed' | 'is_protected'>; showUnsigned?: boolean }) {
  if (!c.is_signed && !c.is_protected) return showUnsigned ? <span className="badge" title="No post-quantum signature on record">Not signed</span> : null;
  return (
    <span className="badges">
      {c.is_signed && <span className="badge badge-ok" title="Creator signature and committed content verify"><Signed />PQ Signed</span>}
      {c.is_protected && <span className="badge badge-solid" title="Transfers require enforced post-quantum authorization"><Shield />PQ Protected</span>}
    </span>
  );
}

export function DemoBadge() {
  return <span className="badge badge-demo" title="Sample data for the Devnet preview">Demo</span>;
}

export function MintStatusText({ status }: { status: MintStatus }) { return <>{MINT_LABEL[status]}</>; }
