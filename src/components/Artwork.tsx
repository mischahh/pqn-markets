import { memo, type JSX } from 'react';
import type { ArtStyle } from '../lib/types';

// Deterministic generative artwork. The same seed, style and palette always
// render the same image, which is exactly what a creator commits to when signing.
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shapes(style: ArtStyle, seed: number, pal: string[]) {
  const r = prng(seed);
  const pick = () => pal[Math.floor(r() * pal.length)];
  const S = 100;
  const bg = pal[pal.length > 2 ? 2 : 0];
  const els: JSX.Element[] = [<rect key="bg" width={S} height={S} fill={bg} />];
  const others = pal.filter((c) => c !== bg);
  const pickO = () => others[Math.floor(r() * others.length)] || pick();

  if (style === 'rings') {
    const cx = 30 + r() * 40, cy = 30 + r() * 40;
    const n = 5 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const rad = 70 - i * (60 / n);
      els.push(<circle key={i} cx={cx + (r() - .5) * 6} cy={cy + (r() - .5) * 6} r={rad} fill={pickO()} />);
    }
    els.push(<circle key="c" cx={cx} cy={cy} r={4 + r() * 6} fill={bg} />);
  } else if (style === 'grid') {
    const n = 3 + Math.floor(r() * 3); const s = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = `${x}-${y}`; const X = x * s, Y = y * s; const t = Math.floor(r() * 5); const c1 = pickO(), c2 = pick();
      els.push(<rect key={'b' + k} x={X} y={Y} width={s + .3} height={s + .3} fill={c2} />);
      if (t === 0) els.push(<circle key={k} cx={X + s / 2} cy={Y + s / 2} r={s * .42} fill={c1} />);
      else if (t === 1) { const cx = r() < .5 ? X : X + s, cy = r() < .5 ? Y : Y + s; els.push(<circle key={k + 'q'} cx={cx} cy={cy} r={s} fill={c1} clipPath={`url(#cl${seed}-${k})`} />, <clipPath key={k + 'c'} id={`cl${seed}-${k}`}><rect x={X} y={Y} width={s} height={s} /></clipPath>); }
      else if (t === 2) els.push(<path key={k} d={r() < .5 ? `M${X},${Y}L${X + s},${Y}L${X},${Y + s}Z` : `M${X + s},${Y}L${X + s},${Y + s}L${X},${Y + s}Z`} fill={c1} />);
      else if (t === 3) els.push(<rect key={k} x={X + s * .25} y={Y + s * .25} width={s * .5} height={s * .5} fill={c1} />);
    }
  } else if (style === 'stripes') {
    const angle = [-30, -15, 15, 30, 45][Math.floor(r() * 5)];
    const n = 7 + Math.floor(r() * 6); const w = 160 / n;
    const g: JSX.Element[] = [];
    for (let i = 0; i < n; i++) g.push(<rect key={i} x={-30 + i * w} y={-30} width={w + .4} height={160} fill={i % 2 ? pickO() : bg} />);
    els.push(<g key="s" transform={`rotate(${angle} 50 50)`}>{g}</g>);
    els.push(<circle key="sun" cx={25 + r() * 50} cy={25 + r() * 50} r={14 + r() * 12} fill={pickO()} />);
  } else if (style === 'blocks') {
    let x = 0;
    while (x < S) {
      const w = 15 + r() * 35; let y = 0;
      while (y < S) { const h = 15 + r() * 40; els.push(<rect key={`${x}-${y}`} x={x} y={y} width={w + .3} height={h + .3} fill={r() < .35 ? bg : pickO()} />); y += h; }
      x += w;
    }
    els.push(<circle key="o" cx={20 + r() * 60} cy={20 + r() * 60} r={8 + r() * 10} fill={pickO()} />);
  } else {
    const rows = 3 + Math.floor(r() * 3); const h = S / rows;
    for (let i = 0; i < rows; i++) {
      const cols = 1 + Math.floor(r() * 3); const w = S / cols;
      for (let j = 0; j < cols; j++) {
        const X = j * w, Y = i * h, k = `${i}-${j}`, up = r() < .5;
        els.push(<rect key={'b' + k} x={X} y={Y} width={w + .3} height={h + .3} fill={pick()} />);
        els.push(<path key={k} d={up ? `M${X},${Y + h} A${w / 2},${h} 0 0 1 ${X + w},${Y + h} Z` : `M${X},${Y} A${w / 2},${h} 0 0 0 ${X + w},${Y} Z`} fill={pickO()} />);
      }
    }
  }
  return els;
}

interface Props { style: ArtStyle; seed: number; palette: string[]; coverUrl?: string | null; title?: string; className?: string }

export const Artwork = memo(function Artwork({ style, seed, palette, coverUrl, title, className }: Props) {
  if (coverUrl) return <img src={coverUrl} alt={title ? `${title} artwork` : ''} className={className} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />;
  const pal = palette?.length ? palette : ['#245C46', '#E9C46A', '#F1EDE4', '#171917'];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} style={{ width: '100%', height: '100%' }} role="img" aria-label={title ? `${title} artwork` : 'Artwork'}>
      {shapes(style, seed, pal)}
    </svg>
  );
});
