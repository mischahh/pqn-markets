import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { WalletPicker } from './components/WalletPicker';
import Home from './pages/Home';
import Explore from './pages/Explore';
import NotFound from './pages/NotFound';

const Collection = lazy(() => import('./pages/Collection'));
const Launch = lazy(() => import('./pages/Launch'));
const Revival = lazy(() => import('./pages/Revival'));
const Verify = lazy(() => import('./pages/Verify'));
const Protect = lazy(() => import('./pages/Protect'));
const Revenue = lazy(() => import('./pages/Revenue'));
const Docs = lazy(() => import('./pages/Docs'));

const TITLES: Record<string, string> = {
  '/explore': 'Explore', '/revival': 'The NFT Revival', '/launch': 'Launch a collection', '/verify': 'Verify',
  '/protect': 'PQ Protected', '/revenue': 'Revenue', '/docs': 'Docs',
};

function ScrollAndTitle() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    const t = TITLES[pathname];
    if (t) document.title = `${t} — PQN Markets`;
    else if (pathname === '/') document.title = 'PQN Markets — The Post-Quantum NFT Launchpad';
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <a href="#main" className="sr-only">Skip to content</a>
      <ScrollAndTitle />
      <Header />
      <main id="main" style={{ minHeight: '70vh' }}>
        <Suspense fallback={<div className="container section-tight"><div className="skel" style={{ height: 320 }} /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/collections/:slug" element={<Collection />} />
            <Route path="/revival" element={<Revival />} />
            <Route path="/launch" element={<Launch />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/protect" element={<Protect />} />
            <Route path="/revenue" element={<Revenue />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <WalletPicker />
    </>
  );
}
