import { Link } from 'react-router-dom';
import type { BoardRow } from '../lib/types';
import { Artwork } from './Artwork';
import { int, sol } from '../lib/format';

export function Leaderboard({ rows, detail = false }: { rows: BoardRow[]; detail?: boolean }) {
  return (
    <ol className="board">
      {rows.map((r) => (
        <li key={r.collection_id}>
          <span className="rank num">{r.rank}</span>
          <Link to={`/collections/${r.slug}`} className="thumb" tabIndex={-1} aria-hidden>
            <Artwork style={r.art_style} seed={r.art_seed} palette={r.art_palette} coverUrl={r.cover_url} />
          </Link>
          <Link to={`/collections/${r.slug}`} className="row-link" style={{ minWidth: 0 }}>
            <div className="name">{r.name}</div>
            <div className="sub num">{int(r.new_holders)} new holders{detail ? ` · ${sol(r.volume_sol)} SOL volume` : ''}</div>
          </Link>
          <span className="score num">{int(r.score)}<small>points</small></span>
        </li>
      ))}
    </ol>
  );
}
