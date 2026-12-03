import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

const TOC = [
  ['overview', 'Overview'], ['security-model', 'Security model'], ['pq-signed', 'PQ Signed'], ['pq-protected', 'PQ Protected'],
  ['revival', 'The NFT Revival'], ['revenue', 'Revenue allocation'], ['launching', 'Launching'], ['devnet-preview', 'Devnet preview'],
];

export default function Docs() {
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  return (
    <div className="container">
      <div className="page-head"><h1 className="h1">Docs</h1><p className="lead">How PQN Markets works, what each status means and what it does not mean.</p></div>
      <div className="docs-layout">
        <nav className="docs-toc" aria-label="On this page">{TOC.map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}</nav>
        <article className="prose">
          <section id="overview">
            <h2>Overview</h2>
            <p>PQN Markets is an NFT launchpad on Solana. Creators launch collections with a post-quantum signature over their content, collectors mint and verify, and a share of platform revenue funds community campaigns.</p>
            <p>Three things are kept strictly apart in the interface: <strong>security status</strong> (PQ Signed, PQ Protected), <strong>mint status</strong> (upcoming, minting, sold out, ended) and <strong>campaign entry</strong>.</p>
          </section>
          <section id="security-model">
            <h2>Security model</h2>
            <p>Solana accounts are secured by Ed25519 signatures. A sufficiently large quantum computer could forge them. PQN Markets adds post-quantum cryptography at two independent levels:</p>
            <ol>
              <li><strong>Provenance (PQ Signed).</strong> Who created a collection and what exactly they committed to.</li>
              <li><strong>Custody (PQ Protected).</strong> Whether a transfer is allowed at all.</li>
            </ol>
            <p>Provenance does not imply custody. A collection can be PQ Signed and still be transferred by anyone who controls the holder’s Solana key. We never show a signature as theft protection.</p>
            <h3>Algorithms</h3>
            <ul>
              <li><code>ML-DSA-65</code> (FIPS 204, formerly CRYSTALS-Dilithium) for post-quantum signatures. Public keys are 1,952 bytes, signatures 3,309 bytes.</li>
              <li><code>SHA-256</code> for the content root.</li>
              <li><code>Ed25519</code> for the creator wallet’s key binding, because that is what Solana wallets sign with today.</li>
            </ul>
            <p>Verification in the browser uses the audited, open-source <code>@noble/post-quantum</code> and <code>@noble/curves</code> libraries.</p>
          </section>
          <section id="pq-signed">
            <h2>PQ Signed</h2>
            <p>At launch, the creator’s browser generates an ML-DSA-65 key pair. The secret key never leaves the browser; the creator can download a backup.</p>
            <ol>
              <li>The collection’s content is written as a canonical JSON <em>commitment</em>: name, symbol, description, supply, price in lamports, mint start, artwork descriptor (or the SHA-256 of an uploaded image), traits, metadata URI and the creator wallet.</li>
              <li>The <em>content root</em> is the SHA-256 of that commitment.</li>
              <li>The ML-DSA-65 key signs <code>PQN-COMMIT-v1:&lt;content root&gt;</code>.</li>
              <li>The creator’s Solana wallet signs a message that binds the key’s fingerprint to the wallet.</li>
            </ol>
            <p>A collection is shown as PQ Signed only if all of these are on record. On the <Link to="/verify">Verify</Link> page anyone can recompute every step and compare the commitment with the current listing.</p>
          </section>
          <section id="pq-protected">
            <h2>PQ Protected</h2>
            <p>PQ Protected collections use a transfer program that requires a valid post-quantum authorization for each transfer. The status appears only when the enforcing program address and its start date are recorded for the collection.</p>
            <p>Protection is opt-in per collection. A collection without it relies on standard Solana signatures for transfers.</p>
          </section>
          <section id="revival">
            <h2>The NFT Revival</h2>
            <p>Campaigns run for a fixed period. Listed, PQ Signed collections that mint on PQN Markets during that period are entered automatically unless the creator opted out.</p>
            <h3>Scoring</h3>
            <p><code>score = 10 × new holders + 20 × campaign volume in SOL</code>, rounded. A new holder is a wallet that mints or buys from the collection for the first time during the campaign. Ties go to the earlier entry.</p>
            <h3>Pool</h3>
            <p>The pool equals the opening balance plus the campaign share of every platform fee earned during the campaign. The share is defined by the revenue epoch in force when the fee was earned.</p>
            <h3>Settlement</h3>
            <p>After the end date the pool buys NFTs from the winning collection at market prices and burns them. It is not paid to the creator and not distributed to holders. Settlement transactions are published on the Revival page.</p>
          </section>
          <section id="revenue">
            <h2>Revenue allocation</h2>
            <p>All platform fees go to one public wallet. Revenue is split three ways: $PQN buybacks and burns, operating costs and NFT campaign funding. The split is set per epoch and can change between epochs; past epochs remain visible on the <Link to="/revenue">Revenue</Link> page. There is no fixed or guaranteed ratio.</p>
            <p>The current platform fee on primary mints is 2.5% of the mint price.</p>
          </section>
          <section id="launching">
            <h2>Launching</h2>
            <p>The launch flow has five steps: collection details, artwork and metadata, mint settings, identity and signing, review. Inputs are saved in your browser until you launch. New launches are reachable by link immediately and appear in Explore once reviewed.</p>
          </section>
          <section id="devnet-preview">
            <h2>Devnet preview</h2>
            <p>This site currently runs on Solana Devnet. Devnet SOL has no monetary value; you can get some from the official faucet at faucet.solana.com. Set your wallet to Devnet before minting.</p>
            <p>Collections, campaigns and revenue records marked <strong>Demo</strong> are sample data that illustrate the product. Their post-quantum signatures are real and verify, but the creators, holders and volumes are illustrative. Records created by real launches and mints on this site link to their Devnet transactions.</p>
          </section>
        </article>
      </div>
    </div>
  );
}
