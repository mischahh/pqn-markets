// Deterministic generative artwork as an SVG string. Shared by the web app
// (Artwork component) and the pqn-metadata edge function, so the NFT image in a
// wallet is identical to what the site shows and what the creator signed.

function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Math.round(n * 1000) / 1000;
const esc = (s) => String(s).replace(/[^#0-9A-Fa-f]/g, '');

export function artSvg(style, seed, palette, idPrefix = 'a') {
  const pal = (palette && palette.length ? palette : ['#245C46', '#E9C46A', '#F1EDE4', '#171917']).map(esc);
  const r = prng(seed);
  const pick = () => pal[Math.floor(r() * pal.length)];
  const S = 100;
  const bg = pal[pal.length > 2 ? 2 : 0];
  const others = pal.filter((c) => c !== bg);
  const pickO = () => others[Math.floor(r() * others.length)] || pick();
  const out = [`<rect width="${S}" height="${S}" fill="${bg}"/>`];
  const id = `${idPrefix}${seed >>> 0}`;

  if (style === 'rings') {
    const cx = 30 + r() * 40, cy = 30 + r() * 40;
    const n = 5 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const rad = 70 - i * (60 / n);
      const x = cx + (r() - 0.5) * 6, y = cy + (r() - 0.5) * 6;
      out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${pickO()}"/>`);
    }
    out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(4 + r() * 6)}" fill="${bg}"/>`);
  } else if (style === 'grid') {
    const n = 3 + Math.floor(r() * 3); const s = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = x * s, Y = y * s; const t = Math.floor(r() * 5); const c1 = pickO(), c2 = pick();
      out.push(`<rect x="${f(X)}" y="${f(Y)}" width="${f(s + 0.3)}" height="${f(s + 0.3)}" fill="${c2}"/>`);
      if (t === 0) out.push(`<circle cx="${f(X + s / 2)}" cy="${f(Y + s / 2)}" r="${f(s * 0.42)}" fill="${c1}"/>`);
      else if (t === 1) {
        const cx = r() < 0.5 ? X : X + s, cy = r() < 0.5 ? Y : Y + s; const cid = `${id}-${x}-${y}`;
        out.push(`<clipPath id="${cid}"><rect x="${f(X)}" y="${f(Y)}" width="${f(s)}" height="${f(s)}"/></clipPath><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(s)}" fill="${c1}" clip-path="url(#${cid})"/>`);
      } else if (t === 2) {
        const d = r() < 0.5 ? `M${f(X)},${f(Y)}L${f(X + s)},${f(Y)}L${f(X)},${f(Y + s)}Z` : `M${f(X + s)},${f(Y)}L${f(X + s)},${f(Y + s)}L${f(X)},${f(Y + s)}Z`;
        out.push(`<path d="${d}" fill="${c1}"/>`);
      } else if (t === 3) out.push(`<rect x="${f(X + s * 0.25)}" y="${f(Y + s * 0.25)}" width="${f(s * 0.5)}" height="${f(s * 0.5)}" fill="${c1}"/>`);
    }
  } else if (style === 'stripes') {
    const angle = [-30, -15, 15, 30, 45][Math.floor(r() * 5)];
    const n = 7 + Math.floor(r() * 6); const w = 160 / n;
    const g = [];
    for (let i = 0; i < n; i++) g.push(`<rect x="${f(-30 + i * w)}" y="-30" width="${f(w + 0.4)}" height="160" fill="${i % 2 ? pickO() : bg}"/>`);
    out.push(`<g transform="rotate(${angle} 50 50)">${g.join('')}</g>`);
    const sx = 25 + r() * 50, sy = 25 + r() * 50, sr = 14 + r() * 12;
    out.push(`<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(sr)}" fill="${pickO()}"/>`);
  } else if (style === 'blocks') {
    let x = 0;
    while (x < S) {
      const w = 15 + r() * 35; let y = 0;
      while (y < S) { const h = 15 + r() * 40; const fill = r() < 0.35 ? bg : pickO(); out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(w + 0.3)}" height="${f(h + 0.3)}" fill="${fill}"/>`); y += h; }
      x += w;
    }
    const ox = 20 + r() * 60, oy = 20 + r() * 60, or = 8 + r() * 10;
    out.push(`<circle cx="${f(ox)}" cy="${f(oy)}" r="${f(or)}" fill="${pickO()}"/>`);
  } else {
    const rows = 3 + Math.floor(r() * 3); const h = S / rows;
    for (let i = 0; i < rows; i++) {
      const cols = 1 + Math.floor(r() * 3); const w = S / cols;
      for (let j = 0; j < cols; j++) {
        const X = j * w, Y = i * h, up = r() < 0.5;
        out.push(`<rect x="${f(X)}" y="${f(Y)}" width="${f(w + 0.3)}" height="${f(h + 0.3)}" fill="${pick()}"/>`);
        const d = up ? `M${f(X)},${f(Y + h)} A${f(w / 2)},${f(h)} 0 0 1 ${f(X + w)},${f(Y + h)} Z` : `M${f(X)},${f(Y)} A${f(w / 2)},${f(h)} 0 0 0 ${f(X + w)},${f(Y)} Z`;
        out.push(`<path d="${d}" fill="${pickO()}"/>`);
      }
    }
  }
  return out.join('');
}

export function artSvgDocument(style, seed, palette, size = 1000) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice">${artSvg(style, seed, palette)}</svg>`;
}
