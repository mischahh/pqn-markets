import { useEffect, useState } from 'react';
import { remaining } from '../lib/format';

export function Countdown({ to, compact }: { to: string; compact?: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const r = remaining(to, now);
  if (r.ms <= 0) return <span>Ended</span>;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (compact) return <span className="num">{r.d > 0 ? `${r.d}d ${r.h}h` : `${r.h}h ${pad(r.m)}m`}</span>;
  return <span className="num" aria-label={`${r.d} days ${r.h} hours ${r.m} minutes`}>{r.d}d {pad(r.h)}h {pad(r.m)}m <span className="muted">{pad(r.s)}s</span></span>;
}
