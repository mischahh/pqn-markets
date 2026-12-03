import { memo, useId, useMemo } from 'react';
import type { ArtStyle } from '../lib/types';
import { artSvg } from '../lib/artSvg.js';

// Deterministic generative artwork. The same seed, style and palette always
// render the same image: on the site, in the wallet and in the signed commitment.
interface Props { style: ArtStyle; seed: number; palette: string[]; coverUrl?: string | null; title?: string; className?: string }

export const Artwork = memo(function Artwork({ style, seed, palette, coverUrl, title, className }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const inner = useMemo(() => artSvg(style, seed, palette, `c${uid}`), [style, seed, palette, uid]);
  if (coverUrl) return <img src={coverUrl} alt={title ? `${title} artwork` : ''} className={className} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} style={{ width: '100%', height: '100%' }}
      role="img" aria-label={title ? `${title} artwork` : 'Artwork'} dangerouslySetInnerHTML={{ __html: inner }} />
  );
});
