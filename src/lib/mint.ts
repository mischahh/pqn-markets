import { SOLANA_RPC } from '../config';
import type { InjectedProvider } from './wallet';

/** Builds and sends the mint payment on Devnet: price to the treasury, fee to the platform wallet. */
export async function sendMintPayment(opts: {
  provider: InjectedProvider; wallet: string; treasury: string; platform: string; priceLamports: number; feeLamports: number;
}): Promise<string> {
  const { Connection, PublicKey, SystemProgram, Transaction } = await import('@solana/web3.js');
  const conn = new Connection(SOLANA_RPC, 'confirmed');
  const from = new PublicKey(opts.wallet);
  const balance = await conn.getBalance(from);
  if (balance < opts.priceLamports + opts.feeLamports + 10000) {
    throw new Error('Not enough Devnet SOL in this wallet. Get free Devnet SOL at faucet.solana.com and try again.');
  }
  const tx = new Transaction();
  tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(opts.treasury), lamports: opts.priceLamports }));
  if (opts.feeLamports > 0) tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(opts.platform), lamports: opts.feeLamports }));
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
  tx.recentBlockhash = blockhash;
  tx.feePayer = from;
  const { signature } = await opts.provider.signAndSendTransaction(tx);
  await conn.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed');
  return signature;
}
