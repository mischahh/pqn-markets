import { TowerMark } from './Logo';
import { Link } from 'react-router-dom';
import { OFFICIAL_SOCIALS } from '../config';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="stack-sm">
            <Link to="/" className="wordmark"><TowerMark className="wordmark-icon" /><b>PQN</b><span>Markets</span></Link>
            <p className="small muted" style={{ maxWidth: 300 }}>The Post-Quantum NFT Launchpad on Solana.</p>
          </div>
          <div>
            <h4>Product</h4>
            <ul><li><Link to="/explore">Explore</Link></li><li><Link to="/revival">Revival</Link></li><li><Link to="/launch">Launch</Link></li></ul>
          </div>
          <div>
            <h4>Trust</h4>
            <ul><li><Link to="/verify">Verify</Link></li><li><Link to="/protect">Protect</Link></li><li><Link to="/revenue">Revenue</Link></li></ul>
          </div>
          <div>
            <h4>Resources</h4>
            <ul>
              <li><Link to="/docs">Docs</Link></li>
              <li><Link to="/docs#security-model">Security model</Link></li>
              {OFFICIAL_SOCIALS.map((s) => <li key={s.href}><a href={s.href} target="_blank" rel="noreferrer">{s.label}</a></li>)}
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} PQN Markets</span>
          <span>Running on Solana Devnet. Nothing on this site is financial advice.</span>
        </div>
      </div>
    </footer>
  );
}
