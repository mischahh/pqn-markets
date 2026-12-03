import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

// Minimal Solana wallet bridge for injected wallets (Phantom, Solflare, Backpack and
// anything exposing the standard window.solana interface).
export interface InjectedProvider {
  publicKey?: { toString(): string } | null;
  isConnected?: boolean;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } } | void>;
  disconnect(): Promise<void>;
  signMessage(msg: Uint8Array, display?: string): Promise<{ signature: Uint8Array } | Uint8Array>;
  signAndSendTransaction(tx: unknown): Promise<{ signature: string }>;
  signTransaction?(tx: any): Promise<any>;
  signAllTransactions?(txs: any[]): Promise<any[]>;
  on?(ev: string, cb: (...a: any[]) => void): void;
  off?(ev: string, cb: (...a: any[]) => void): void;
}

export interface WalletOption { id: string; name: string; get: () => InjectedProvider | undefined; install: string }

const w = () => (typeof window === 'undefined' ? ({} as any) : (window as any));
export const WALLETS: WalletOption[] = [
  { id: 'phantom', name: 'Phantom', get: () => w().phantom?.solana ?? (w().solana?.isPhantom ? w().solana : undefined), install: 'https://phantom.com/download' },
  { id: 'solflare', name: 'Solflare', get: () => (w().solflare?.isSolflare ? w().solflare : undefined), install: 'https://solflare.com/download' },
  { id: 'backpack', name: 'Backpack', get: () => w().backpack?.solana ?? w().backpack, install: 'https://backpack.app/download' },
];

interface WalletState {
  address: string | null;
  walletName: string | null;
  connecting: boolean;
  error: string | null;
  available: WalletOption[];
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
  connect: (id: string) => Promise<string | null>;
  disconnect: () => Promise<void>;
  provider: () => InjectedProvider | undefined;
  signMessage: (text: string) => Promise<Uint8Array>;
}

const Ctx = createContext<WalletState | null>(null);
const LS_KEY = 'pqn.wallet';

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [walletId, setWalletId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [available, setAvailable] = useState<WalletOption[]>([]);

  useEffect(() => {
    const scan = () => setAvailable(WALLETS.filter((o) => !!o.get()));
    scan();
    const t = setTimeout(scan, 600); // some wallets inject late
    return () => clearTimeout(t);
  }, []);

  const provider = useCallback(() => WALLETS.find((o) => o.id === walletId)?.get(), [walletId]);

  const connect = useCallback(async (id: string) => {
    const opt = WALLETS.find((o) => o.id === id);
    const p = opt?.get();
    if (!opt || !p) { setError('Wallet not found in this browser.'); return null; }
    setConnecting(true); setError(null);
    try {
      const res = await p.connect();
      const pk = (res && 'publicKey' in res ? res.publicKey : p.publicKey)?.toString() ?? null;
      setAddress(pk); setWalletId(id); setPickerOpen(false);
      try { localStorage.setItem(LS_KEY, id); } catch { /* storage unavailable */ }
      return pk;
    } catch (e: any) {
      setError(e?.message?.includes('reject') ? 'Connection request was declined.' : (e?.message || 'Could not connect.'));
      return null;
    } finally { setConnecting(false); }
  }, []);

  // Silent reconnect for wallets the user already trusted.
  useEffect(() => {
    let id: string | null = null;
    try { id = localStorage.getItem(LS_KEY); } catch { /* ignore */ }
    const p = id ? WALLETS.find((o) => o.id === id)?.get() : undefined;
    if (!id || !p) return;
    p.connect({ onlyIfTrusted: true }).then((res) => {
      const pk = (res && 'publicKey' in res ? res.publicKey : p.publicKey)?.toString();
      if (pk) { setAddress(pk); setWalletId(id); }
    }).catch(() => undefined);
  }, [available.length]);

  useEffect(() => {
    const p = provider();
    if (!p?.on) return;
    const onChange = (pk: any) => setAddress(pk ? pk.toString() : null);
    const onDisc = () => setAddress(null);
    p.on('accountChanged', onChange);
    p.on('disconnect', onDisc);
    return () => { p.off?.('accountChanged', onChange); p.off?.('disconnect', onDisc); };
  }, [provider]);

  const disconnect = useCallback(async () => {
    try { await provider()?.disconnect(); } catch { /* ignore */ }
    setAddress(null); setWalletId(null);
    try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
  }, [provider]);

  const signMessage = useCallback(async (text: string) => {
    const p = provider();
    if (!p) throw new Error('Connect a wallet first.');
    const res = await p.signMessage(new TextEncoder().encode(text), 'utf8');
    return res instanceof Uint8Array ? res : res.signature;
  }, [provider]);

  const value = useMemo<WalletState>(() => ({
    address, walletName: WALLETS.find((o) => o.id === walletId)?.name ?? null, connecting, error, available,
    pickerOpen, openPicker: () => { setError(null); setPickerOpen(true); }, closePicker: () => setPickerOpen(false),
    connect, disconnect, provider, signMessage,
  }), [address, walletId, connecting, error, available, pickerOpen, connect, disconnect, provider, signMessage]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useWallet outside provider');
  return v;
}
