# PQN Markets

The Post-Quantum NFT Launchpad on Solana. *Make NFTs cool again.*

- **Frontend:** Vite + React + TypeScript (`src/`), deployed on Vercel.
- **Backend:** Supabase (Postgres tables prefixed `pqn_`, edge functions in `supabase/functions/`).
- **Crypto:** ML-DSA-65 (FIPS 204) via `@noble/post-quantum`, Ed25519 wallet bindings, SHA-256 content roots. Verification runs in the browser.
- **Network:** Solana Devnet preview.

## Develop

```bash
npm install
npm run dev
```

Public config (Supabase URL, publishable key, site URL) lives in `src/config.ts` with optional `VITE_*` overrides. No secret keys are used in the frontend.

## Database

- `supabase/migrations/` — schema, views, RLS, grants, functions, trigger, storage bucket.
- `supabase/seed.sql` — demo data generator output (`npm run seed`). Demo signatures are created once by the `pqn-seed-sign` edge function.

## Edge functions

- `pqn-launch` — verifies the ML-DSA-65 signature and wallet binding, then stores a pending collection.
- `pqn-confirm-mint` — checks the Devnet payment transaction before recording a mint.
- `pqn-seed-sign` — one-time signer for demo data; inert once done.
