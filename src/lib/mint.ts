import { SOLANA_RPC, SUPABASE_URL } from '../config';
import type { InjectedProvider } from './wallet';

export const MAX_PER_TX = 3;
export const metadataUri = (slug: string, n: number) => `${SUPABASE_URL}/functions/v1/pqn-metadata?c=${encodeURIComponent(slug)}&n=${n}`;

/**
 * One Devnet transaction that pays the treasury and the platform fee and creates
 * one Metaplex Core NFT per unit, owned by the minting wallet.
 */
export async function mintNfts(opts: {
  provider: InjectedProvider; wallet: string; treasury: string; platform: string;
  priceLamports: number; feeLamports: number; slug: string; name: string; startNumber: number; quantity: number;
}): Promise<{ signature: string; assets: string[] }> {
  const [{ createUmi }, { mplCore, create }, { walletAdapterIdentity }, umiLib, { transferSol, setComputeUnitLimit }, { base58 }, web3] = await Promise.all([
    import('@metaplex-foundation/umi-bundle-defaults'),
    import('@metaplex-foundation/mpl-core'),
    import('@metaplex-foundation/umi-signer-wallet-adapters'),
    import('@metaplex-foundation/umi'),
    import('@metaplex-foundation/mpl-toolbox'),
    import('@metaplex-foundation/umi/serializers'),
    import('@solana/web3.js'),
  ]);
  const { generateSigner, publicKey, lamports, transactionBuilder } = umiLib;
  const conn = new web3.Connection(SOLANA_RPC, 'confirmed');
  const balance = await conn.getBalance(new web3.PublicKey(opts.wallet));
  if (balance < opts.priceLamports + opts.feeLamports + 5_000_000 * opts.quantity) {
    throw new Error('Not enough Devnet SOL in this wallet. Get free Devnet SOL at faucet.solana.com and try again.');
  }
  const p = opts.provider;
  const adapter = {
    publicKey: new web3.PublicKey(opts.wallet),
    signTransaction: (tx: any) => p.signTransaction!(tx),
    signAllTransactions: (txs: any[]) => (p.signAllTransactions ? p.signAllTransactions(txs) : Promise.all(txs.map((t) => p.signTransaction!(t)))),
    signMessage: async (m: Uint8Array) => { const r = await p.signMessage(m); return r instanceof Uint8Array ? r : r.signature; },
  };
  const umi = createUmi(SOLANA_RPC).use(mplCore()).use(walletAdapterIdentity(adapter as any));

  let builder = transactionBuilder().add(setComputeUnitLimit(umi, { units: 200_000 * opts.quantity + 50_000 }))
    .add(transferSol(umi, { destination: publicKey(opts.treasury), amount: lamports(opts.priceLamports) }));
  if (opts.feeLamports > 0) builder = builder.add(transferSol(umi, { destination: publicKey(opts.platform), amount: lamports(opts.feeLamports) }));
  const assets: string[] = [];
  for (let i = 0; i < opts.quantity; i++) {
    const asset = generateSigner(umi);
    assets.push(asset.publicKey.toString());
    const n = opts.startNumber + i;
    builder = builder.add(create(umi, { asset, name: `${opts.name} #${n}`.slice(0, 32), uri: metadataUri(opts.slug, n) }));
  }
  const res = await builder.sendAndConfirm(umi, { confirm: { commitment: 'confirmed' } });
  return { signature: base58.deserialize(res.signature)[0], assets };
}
