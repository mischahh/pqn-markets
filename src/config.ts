// Public configuration. Env vars win; the fallbacks keep the site working if
// hosting variables are missing. Only public values belong here — never service keys.
const env = import.meta.env;
export const SUPABASE_URL: string = env.VITE_SUPABASE_URL || 'https://vpcusenqsgvqtbgdttlv.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY: string = env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_A1Za_BLqI3lY9iIrSXIMIA_XRbVXNy_';
export const SITE_URL: string = env.VITE_SITE_URL || 'https://pqn-markets.vercel.app';
export const SOLANA_NETWORK = 'devnet' as const;
export const SOLANA_RPC = 'https://api.devnet.solana.com';
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=${SOLANA_NETWORK}`;
export const explorerAddr = (addr: string) => `https://explorer.solana.com/address/${addr}?cluster=${SOLANA_NETWORK}`;

// Verified official channels. Left empty on purpose until each one is verified.
export const OFFICIAL_SOCIALS: { label: string; href: string }[] = [];
