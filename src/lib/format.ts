export function sol(v: number | null | undefined, digits?: number) {
  if (v == null || isNaN(Number(v))) return '—';
  const n = Number(v);
  const d = digits ?? (n === 0 ? 0 : n < 1 ? 3 : n < 100 ? 2 : 1);
  return n.toLocaleString('en-US', { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
}
export const int = (v: number | null | undefined) => (v == null ? '—' : Number(v).toLocaleString('en-US'));
export const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;
export const bps = (v: number) => `${(v / 100).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;
export function shortAddr(a: string | null | undefined, n = 4) {
  if (!a) return '—';
  return a.length <= n * 2 + 3 ? a : `${a.slice(0, n)}…${a.slice(-n)}`;
}
export function date(v: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!v) return '—';
  return new Date(v).toLocaleDateString('en-US', opts);
}
export function dateTime(v: string | null | undefined) {
  if (!v) return '—';
  return new Date(v).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
}
export function relative(v: string) {
  const diff = (Date.now() - new Date(v).getTime()) / 1000;
  const abs = Math.abs(diff);
  const units: [number, string][] = [[86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [s, u] of units) if (abs >= s) {
    const n = Math.floor(abs / s);
    return diff > 0 ? `${n} ${u}${n > 1 ? 's' : ''} ago` : `in ${n} ${u}${n > 1 ? 's' : ''}`;
  }
  return 'just now';
}
export function remaining(to: string, now = Date.now()) {
  const ms = Math.max(0, new Date(to).getTime() - now);
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4), s = Math.floor((ms % 6e4) / 1e3);
  return { ms, d, h, m, s };
}
export const progress = (minted: number, supply: number) => (supply ? Math.min(1, minted / supply) : 0);
