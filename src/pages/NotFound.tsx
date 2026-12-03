import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <div className="container section">
      <span className="eyebrow">404</span>
      <h1 className="h1 mt-16">This page doesn’t exist.</h1>
      <p className="lead mt-16">The link may be broken or the page may have moved.</p>
      <div className="row mt-32"><Link to="/" className="btn btn-primary">Go home</Link><Link to="/explore" className="btn btn-secondary">Explore collections</Link></div>
    </div>
  );
}
