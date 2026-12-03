import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes, randomBytes } from '@noble/hashes/utils.js';
import { base58, base64 } from '@scure/base';
import { canonicalize, buildCommitment, COMMIT_PREFIX, bindingMessage } from '../lib/commitment.js';
import { Artwork } from '../components/Artwork';
import { CollectionCard } from '../components/CollectionCard';
import { Alert } from '../components/States';
import { Check } from '../components/Icons';
import { useWallet } from '../lib/wallet';
import { supabase } from '../lib/supabase';
import { invokeFunction } from '../lib/api';
import { invalidate } from '../lib/useQuery';
import { dateTime, shortAddr, sol } from '../lib/format';
import type { ArtStyle, Collection } from '../lib/types';

const STEPS = ['Collection details', 'Artwork and metadata', 'Mint settings', 'Identity and signing', 'Review and launch'];
const STYLES: ArtStyle[] = ['rings', 'grid', 'stripes', 'blocks', 'arcs'];
const PALETTES = [
  ['#245C46', '#E9C46A', '#F4F1E8', '#171917', '#D96C47'],
  ['#C8553D', '#F2D0A4', '#2D3047', '#F7F3E8', '#93B7BE'],
  ['#3A5A40', '#A3B18A', '#DAD7CD', '#E9C46A', '#1B1F1B'],
  ['#E07A5F', '#3D405B', '#81B29A', '#F2CC8F', '#F4F1DE'],
  ['#1D3557', '#E63946', '#F1FAEE', '#F4A261', '#14213D'],
  ['#B5485D', '#F4C2C2', '#F9F3EA', '#5E2B3A', '#E8A87C'],
];
const LS = 'pqn.launch.draft.v1';

interface Draft {
  name: string; slug: string; slugTouched: boolean; symbol: string; description: string; creator_name: string;
  website_url: string; x_url: string; discord_url: string;
  art_mode: 'generative' | 'upload'; art_style: ArtStyle; art_seed: number; palette: number;
  cover_url: string; cover_sha256: string; traits: string[]; metadata_uri: string;
  mint_price_sol: string; supply: string; per_wallet_limit: string; mint_start: string; treasury_wallet: string; campaign_opt_in: boolean;
}

const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const EMPTY: Draft = {
  name: '', slug: '', slugTouched: false, symbol: '', description: '', creator_name: '', website_url: '', x_url: '', discord_url: '',
  art_mode: 'generative', art_style: 'rings', art_seed: 4242, palette: 0, cover_url: '', cover_sha256: '', traits: ['Background', 'Composition'], metadata_uri: '',
  mint_price_sol: '0.05', supply: '1000', per_wallet_limit: '5', mint_start: toLocalInput(new Date()), treasury_wallet: '', campaign_opt_in: true,
};
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const isHttps = (v: string) => !v || /^https:\/\/[^\s]+\.[^\s]+$/.test(v);
const isAddr = (v: string) => { try { return base58.decode(v).length === 32; } catch { return false; } };

function validate(d: Draft, step: number): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === 0) {
    if (d.name.trim().length < 2) e.name = 'Enter a name with at least 2 characters.';
    else if (d.name.length > 60) e.name = 'Keep the name under 60 characters.';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug) || d.slug.length < 3) e.slug = 'Use 3–48 lowercase letters, numbers and single hyphens.';
    if (!/^[A-Z0-9]{2,10}$/.test(d.symbol)) e.symbol = 'Use 2–10 capital letters or numbers.';
    if (d.creator_name.trim().length < 2) e.creator_name = 'Enter the name collectors should see.';
    if (d.description.length > 1200) e.description = 'Keep the description under 1,200 characters.';
    for (const k of ['website_url', 'x_url', 'discord_url'] as const) if (!isHttps(d[k])) e[k] = 'Use a full https:// link.';
  }
  if (step === 1) {
    if (d.art_mode === 'upload' && !d.cover_url) e.cover = 'Upload a cover image or switch to a generative cover.';
    if (d.traits.some((t) => !t.trim() || t.length > 32)) e.traits = 'Trait names need 1–32 characters.';
    if (!isHttps(d.metadata_uri)) e.metadata_uri = 'Use a full https:// link.';
  }
  if (step === 2) {
    const p = Number(d.mint_price_sol), s = Number(d.supply), w = Number(d.per_wallet_limit);
    if (d.mint_price_sol === '' || isNaN(p) || p < 0 || p > 1000) e.mint_price_sol = 'Enter a price between 0 and 1,000 SOL.';
    else if (Math.round(p * 1e4) / 1e4 !== p) e.mint_price_sol = 'Use at most 4 decimal places.';
    if (!Number.isInteger(s) || s < 1 || s > 100000) e.supply = 'Supply must be a whole number from 1 to 100,000.';
    if (!Number.isInteger(w) || w < 1 || w > 100) e.per_wallet_limit = 'Choose a limit from 1 to 100.';
    const t = new Date(d.mint_start).getTime();
    if (isNaN(t)) e.mint_start = 'Choose a date and time.';
    else if (t < Date.now() - 7 * 864e5) e.mint_start = 'Choose today or a later date.';
    if (d.treasury_wallet && !isAddr(d.treasury_wallet)) e.treasury_wallet = 'This is not a valid Solana address.';
  }
  return e;
}

function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: React.ReactNode; id: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <span className="err" id={`${id}-err`}>{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

async function fileSha256(file: File) {
  const buf = await file.arrayBuffer();
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)));
}

export default function Launch() {
  const w = useWallet();
  const [d, setD] = useState<Draft>(() => {
    try { const raw = localStorage.getItem(LS); if (raw) return { ...EMPTY, ...JSON.parse(raw) }; } catch { /* ignore */ }
    return EMPTY;
  });
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [showErr, setShowErr] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);


  // Signing state stays in memory only. The secret key is never stored or sent.
  const [keySeed, setKeySeed] = useState<Uint8Array | null>(null);
  const keys = useMemo(() => (keySeed ? ml_dsa65.keygen(keySeed) : null), [keySeed]);
  const fp = useMemo(() => (keys ? bytesToHex(sha256(keys.publicKey)) : null), [keys]);
  const [pqSig, setPqSig] = useState<{ root: string; sig: Uint8Array } | null>(null);
  const [binding, setBinding] = useState<{ wallet: string; fp: string; sig: Uint8Array } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [signErr, setSignErr] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [launched, setLaunched] = useState<{ slug: string; root: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify(d)); } catch { /* ignore */ } }, 400);
    return () => clearTimeout(t);
  }, [d]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => {
    const n = { ...p, [k]: v };
    if (k === 'name' && !p.slugTouched) n.slug = slugify(String(v));
    if (k === 'slug') n.slugTouched = true;
    if (k === 'symbol') n.symbol = String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    return n;
  });

  const palette = PALETTES[d.palette] ?? PALETTES[0];
  const collectionInput = useMemo(() => ({
    slug: d.slug, name: d.name.trim(), symbol: d.symbol, description: d.description, creator_name: d.creator_name.trim(),
    creator_wallet: w.address ?? '', website_url: d.website_url || null, x_url: d.x_url || null, discord_url: d.discord_url || null,
    cover_url: d.art_mode === 'upload' ? d.cover_url || null : null, cover_sha256: d.art_mode === 'upload' ? d.cover_sha256 || null : null,
    art_style: d.art_style, art_seed: d.art_seed, art_palette: palette,
    traits: d.traits.filter((t) => t.trim()).map((t) => ({ type: t.trim() })), metadata_uri: d.metadata_uri || null,
    mint_price_sol: Number(d.mint_price_sol), supply: Number(d.supply), per_wallet_limit: Number(d.per_wallet_limit),
    mint_start: isNaN(new Date(d.mint_start).getTime()) ? '' : new Date(d.mint_start).toISOString(), treasury_wallet: d.treasury_wallet || null, campaign_opt_in: d.campaign_opt_in,
  }), [d, w.address, palette]);
  const root = useMemo(() => {
    if (!w.address || isNaN(new Date(d.mint_start).getTime())) return null;
    return bytesToHex(sha256(utf8ToBytes(canonicalize(buildCommitment(collectionInput)))));
  }, [collectionInput, w.address, d.mint_start]);

  const signedOk = !!pqSig && pqSig.root === root;
  const boundOk = !!binding && binding.wallet === w.address && binding.fp === fp;
  const errors = validate(d, step);
  const stepValid = (i: number) => (i === 3 ? !!w.address && signedOk && boundOk : Object.keys(validate(d, i)).length === 0);

  function go(next: number) {
    if (next > step) {
      for (let i = step; i < next; i++) if (!stepValid(i)) { setStep(i); setShowErr(true); return; }
    }
    setShowErr(false);
    setStep(next);
    setMaxStep((m) => Math.max(m, next));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function onUpload(file: File | undefined) {
    if (!file) return;
    setUploadErr(null);
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { setUploadErr('Use a PNG, JPEG, WebP or GIF image.'); return; }
    if (file.size > 4 * 1024 * 1024) { setUploadErr('The image must be 4 MB or smaller.'); return; }
    setUploading(true);
    try {
      const hash = await fileSha256(file);
      const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
      const path = `uploads/${hash.slice(0, 16)}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('pqn-covers').upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from('pqn-covers').getPublicUrl(path);
      setD((p) => ({ ...p, cover_url: data.publicUrl, cover_sha256: hash }));
    } catch (e: any) {
      setUploadErr(e?.message || 'Upload failed. Try again.');
    } finally { setUploading(false); }
  }

  function generateKey() {
    setSignErr(null); setPqSig(null); setBinding(null);
    setKeySeed(randomBytes(32));
  }

  function downloadBackup() {
    if (!keySeed || !fp) return;
    const blob = new Blob([JSON.stringify({ scheme: 'ML-DSA-65', seed_hex: bytesToHex(keySeed), key_fingerprint: fp, collection: d.slug, created_at: new Date().toISOString(),
      note: 'Keep this file private. The seed regenerates your ML-DSA-65 secret key.' }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pqn-key-${d.slug || 'collection'}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function signContent() {
    if (!keys || !root) return;
    setBusy('pq'); setSignErr(null);
    setTimeout(() => {
      try { setPqSig({ root, sig: ml_dsa65.sign(utf8ToBytes(COMMIT_PREFIX + root), keys.secretKey) }); }
      catch (e: any) { setSignErr(e?.message || 'Signing failed.'); }
      finally { setBusy(null); }
    }, 20);
  }

  async function bindKey() {
    if (!fp || !w.address) return;
    setBusy('bind'); setSignErr(null);
    try {
      const sig = await w.signMessage(bindingMessage(w.address, fp));
      setBinding({ wallet: w.address, fp, sig });
    } catch (e: any) {
      setSignErr(/reject|declin|cancel/i.test(String(e?.message)) ? 'You declined the signature request in your wallet.' : (e?.message || 'Your wallet could not sign the message.'));
    } finally { setBusy(null); }
  }

  async function launch() {
    if (!keys || !pqSig || !binding || !signedOk || !boundOk) { setStep(3); return; }
    setBusy('launch'); setSubmitErr(null);
    try {
      const res = await invokeFunction<{ slug: string; content_root: string }>('pqn-launch', {
        collection: collectionInput,
        pq_public_key: base64.encode(keys.publicKey),
        pq_signature: base64.encode(pqSig.sig),
        wallet_binding_signature: base58.encode(binding.sig),
      });
      setLaunched({ slug: res.slug, root: res.content_root });
      invalidate('collection');
      try { localStorage.removeItem(LS); } catch { /* ignore */ }
    } catch (e: any) {
      setSubmitErr(e?.message || 'Launch failed. Try again.');
    } finally { setBusy(null); }
  }

  const preview: Collection = {
    id: 'preview', slug: d.slug || 'your-collection', name: d.name || 'Untitled collection', symbol: d.symbol, description: d.description,
    creator_name: d.creator_name || 'You', creator_wallet: w.address ?? '', website_url: null, x_url: null, discord_url: null,
    cover_url: d.art_mode === 'upload' ? d.cover_url || null : null, cover_sha256: null, art_style: d.art_style, art_seed: d.art_seed, art_palette: palette,
    traits: [], metadata_uri: null, mint_price_sol: Number(d.mint_price_sol) || 0, supply: Number(d.supply) || 1, minted: 0, per_wallet_limit: 1,
    mint_start: isNaN(new Date(d.mint_start).getTime()) ? new Date().toISOString() : new Date(d.mint_start).toISOString(), mint_end: null, treasury_wallet: '', content_root: null, pq_scheme: null, pq_key_fingerprint: null,
    signed_at: null, protection_program: null, protection_enforced_at: null, review_status: 'pending', is_demo: false, created_at: new Date().toISOString(),
    mint_status: 'upcoming', is_signed: signedOk && boundOk, is_protected: false, mints_7d: 0, active_campaign_id: null,
  };

  const err = (k: string) => (showErr ? errors[k] : undefined);
  const inv = (k: string) => (showErr && errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `${k}-err` } : {});

  if (launched) {
    return (
      <div className="container section">
        <div className="stack-lg" style={{ maxWidth: 640 }}>
          <span className="badge badge-ok" style={{ justifySelf: 'start' }}><Check />Launched</span>
          <h1 className="h1">{d.name} is live.</h1>
          <p className="lead">Your collection is listed in Explore{d.campaign_opt_in ? ' and competing in the current Revival' : ''}. Every NFT minted from it is a Metaplex Core NFT sent straight to the collector’s wallet.</p>
          <div className="panel panel-pad"><dl className="kv"><dt>Collection URL</dt><dd className="mono">/collections/{launched.slug}</dd><dt>Content root</dt><dd className="mono">{shortAddr(launched.root, 12)}</dd><dt>Status</dt><dd>Listed</dd></dl></div>
          <Alert kind="warn">Keep your key backup file safe. You need it to sign future updates to this collection.</Alert>
          <div className="row"><Link to={`/collections/${launched.slug}`} className="btn btn-primary">View collection</Link><Link to={`/verify?c=${launched.slug}`} className="btn btn-secondary">Verify signature</Link></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-head">
        <h1 className="h1">Launch a collection</h1>
        <p className="lead">Five steps. Your inputs are saved in this browser as you go.</p>
      </div>
      <div className="wizard">
        <ol className="steps" aria-label="Launch steps">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button aria-current={i === step ? 'step' : undefined} className={i < step && stepValid(i) ? 'done' : ''} disabled={i > maxStep} onClick={() => go(i)}>
                <span className="idx num">{i < step && stepValid(i) ? <Check width={12} height={12} /> : i + 1}</span>{s}
              </button>
            </li>
          ))}
        </ol>

        <div className="wizard-body">
          <div className="mobile-steps">
            <div className="between small"><strong>Step {step + 1} of {STEPS.length}</strong><span className="muted">{STEPS[step]}</span></div>
            <div className="progress accent"><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
          </div>
          <h2 className="h3">{STEPS[step]}</h2>

          {step === 0 && (
            <div className="form-grid">
              <Field id="name" label="Collection name" error={err('name')}><input id="name" className="input" value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Quiet Harbours" maxLength={60} {...inv('name')} /></Field>
              <Field id="symbol" label="Symbol" hint="Shown in wallets, e.g. QHARB." error={err('symbol')}><input id="symbol" className="input" value={d.symbol} onChange={(e) => set('symbol', e.target.value)} placeholder="QHARB" {...inv('symbol')} /></Field>
              <div className="full"><Field id="slug" label="Collection URL" hint="Can’t be changed after launch." error={err('slug')}>
                <div className="input-group"><span className="addon pre">/collections/</span><input id="slug" className="input" value={d.slug} onChange={(e) => set('slug', slugify(e.target.value))} {...inv('slug')} /></div>
              </Field></div>
              <div className="full"><Field id="description" label="Description" hint={`${d.description.length} / 1,200`} error={err('description')}><textarea id="description" className="textarea" value={d.description} onChange={(e) => set('description', e.target.value)} placeholder="What is this collection about?" {...inv('description')} /></Field></div>
              <Field id="creator_name" label="Creator name" error={err('creator_name')}><input id="creator_name" className="input" value={d.creator_name} onChange={(e) => set('creator_name', e.target.value)} placeholder="Your name or studio" {...inv('creator_name')} /></Field>
              <Field id="website_url" label="Website" hint="Optional" error={err('website_url')}><input id="website_url" className="input" value={d.website_url} onChange={(e) => set('website_url', e.target.value.trim())} placeholder="https://" {...inv('website_url')} /></Field>
              <Field id="x_url" label="X profile" hint="Optional" error={err('x_url')}><input id="x_url" className="input" value={d.x_url} onChange={(e) => set('x_url', e.target.value.trim())} placeholder="https://x.com/…" {...inv('x_url')} /></Field>
              <Field id="discord_url" label="Discord" hint="Optional" error={err('discord_url')}><input id="discord_url" className="input" value={d.discord_url} onChange={(e) => set('discord_url', e.target.value.trim())} placeholder="https://discord.gg/…" {...inv('discord_url')} /></Field>
            </div>
          )}

          {step === 1 && (
            <div className="stack-lg">
              <div className="tabs" role="tablist" aria-label="Cover type" style={{ justifySelf: 'start' }}>
                <button role="tab" className="tab" aria-selected={d.art_mode === 'generative'} onClick={() => set('art_mode', 'generative')}>Generative cover</button>
                <button role="tab" className="tab" aria-selected={d.art_mode === 'upload'} onClick={() => set('art_mode', 'upload')}>Upload image</button>
              </div>
              {d.art_mode === 'generative' ? (
                <div className="stack-lg">
                  <div className="stack-sm"><span className="label">Composition</span>
                    <div className="style-opts">{STYLES.map((s) => (
                      <button key={s} className="style-opt" aria-pressed={d.art_style === s} aria-label={s} onClick={() => set('art_style', s)}><Artwork style={s} seed={d.art_seed} palette={palette} /></button>
                    ))}</div>
                  </div>
                  <div className="stack-sm"><span className="label">Palette</span>
                    <div className="swatches">{PALETTES.map((p, i) => (
                      <button key={i} className="swatch-opt" aria-pressed={d.palette === i} aria-label={`Palette ${i + 1}`} onClick={() => set('palette', i)}>{p.map((c) => <span key={c} style={{ background: c }} />)}</button>
                    ))}</div>
                  </div>
                  <div className="row"><button className="btn btn-secondary btn-sm" onClick={() => set('art_seed', Math.floor(Math.random() * 1e6))}>Shuffle variation</button><span className="xs muted num">Seed {d.art_seed}</span></div>
                </div>
              ) : (
                <div className="stack">
                  <label className="empty" style={{ cursor: 'pointer', padding: 32 }}>
                    {d.cover_url ? <img src={d.cover_url} alt="Uploaded cover" style={{ maxHeight: 220, borderRadius: 8 }} /> : <strong>Choose a cover image</strong>}
                    <span className="small muted">PNG, JPEG, WebP or GIF, up to 4 MB. Its SHA-256 hash becomes part of your signed commitment.</span>
                    <span className="btn btn-secondary btn-sm">{uploading ? <><span className="spinner" />Uploading…</> : d.cover_url ? 'Replace image' : 'Select file'}</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => onUpload(e.target.files?.[0])} disabled={uploading} />
                  </label>
                  {d.cover_sha256 && <span className="xs muted">SHA-256 <span className="mono">{d.cover_sha256}</span></span>}
                  {(uploadErr || err('cover')) && <span className="field"><span className="err">{uploadErr || err('cover')}</span></span>}
                </div>
              )}
              <div className="stack-sm">
                <span className="label">Trait types</span>
                <span className="hint small muted">The attributes every NFT in this collection will have.</span>
                {d.traits.map((t, i) => (
                  <div key={i} className="trait-row">
                    <input className="input" aria-label={`Trait ${i + 1}`} value={t} maxLength={32} onChange={(e) => set('traits', d.traits.map((x, j) => (j === i ? e.target.value : x)))} />
                    <button className="btn btn-ghost" onClick={() => set('traits', d.traits.filter((_, j) => j !== i))} aria-label={`Remove trait ${t}`}>Remove</button>
                  </div>
                ))}
                {d.traits.length < 20 && <button className="btn btn-secondary btn-sm" style={{ justifySelf: 'start' }} onClick={() => set('traits', [...d.traits, ''])}>Add trait</button>}
                {err('traits') && <span className="field"><span className="err">{err('traits')}</span></span>}
              </div>
              <Field id="metadata_uri" label="Metadata base URI" hint="Optional. Where item metadata is hosted, e.g. Arweave or IPFS gateway." error={err('metadata_uri')}>
                <input id="metadata_uri" className="input" value={d.metadata_uri} onChange={(e) => set('metadata_uri', e.target.value.trim())} placeholder="https://" {...inv('metadata_uri')} />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="form-grid">
              <Field id="price" label="Mint price" error={err('mint_price_sol')}><div className="input-group"><input id="price" className="input num" inputMode="decimal" value={d.mint_price_sol} onChange={(e) => set('mint_price_sol', e.target.value.replace(',', '.'))} {...inv('mint_price_sol')} /><span className="addon">SOL</span></div></Field>
              <Field id="supply" label="Supply" error={err('supply')}><input id="supply" className="input num" inputMode="numeric" value={d.supply} onChange={(e) => set('supply', e.target.value.replace(/\D/g, ''))} {...inv('supply')} /></Field>
              <Field id="limit" label="Limit per wallet" error={err('per_wallet_limit')}><input id="limit" className="input num" inputMode="numeric" value={d.per_wallet_limit} onChange={(e) => set('per_wallet_limit', e.target.value.replace(/\D/g, ''))} {...inv('per_wallet_limit')} /></Field>
              <Field id="start" label="Mint opens" hint="Your local time. Leave as now to open minting right after launch." error={err('mint_start')}><input id="start" type="datetime-local" className="input" value={d.mint_start} onChange={(e) => set('mint_start', e.target.value)} {...inv('mint_start')} /></Field>
              <div className="full"><Field id="treasury" label="Treasury wallet" hint="Optional. Mint payments go here. Defaults to your creator wallet." error={err('treasury_wallet')}><input id="treasury" className="input mono" value={d.treasury_wallet} onChange={(e) => set('treasury_wallet', e.target.value.trim())} placeholder="Solana address" {...inv('treasury_wallet')} /></Field></div>
              <div className="full panel panel-pad stack-sm">
                <label className="check"><input type="checkbox" checked={d.campaign_opt_in} onChange={(e) => set('campaign_opt_in', e.target.checked)} />
                  <span><strong>Enter The NFT Revival</strong><br /><span className="small muted">Compete for the shared pool. If you win, the pool buys and burns NFTs from your collection. It is not paid to you.</span></span></label>
              </div>
              <div className="full small muted">Platform fee: 2.5% of the mint price, paid by the minter. You receive {sol(Number(d.mint_price_sol) || 0)} SOL per NFT.</div>
            </div>
          )}

          {step === 3 && (
            <div className="stack">
              <p className="muted">Your content is signed with ML-DSA-65 in this browser. The secret key is never uploaded. Your Solana wallet then confirms that the key belongs to you.</p>
              <div className="panel" style={{ padding: '0 20px' }}>
                <div className="signing-steps">
                  <div className={`signing-step ${w.address ? 'done' : ''}`}>
                    <span className="idx">{w.address ? <Check width={13} height={13} /> : 1}</span>
                    <div className="stack-sm"><strong>Connect your creator wallet</strong><span className="small muted">{w.address ? <>Connected <span className="mono">{shortAddr(w.address, 6)}</span> · {w.walletName}</> : 'This wallet becomes the verified creator of the collection.'}</span></div>
                    {!w.address && <button className="btn btn-dark btn-sm" onClick={w.openPicker}>Connect wallet</button>}
                  </div>
                  <div className={`signing-step ${fp ? 'done' : ''}`}>
                    <span className="idx">{fp ? <Check width={13} height={13} /> : 2}</span>
                    <div className="stack-sm" style={{ minWidth: 0 }}><strong>Create a post-quantum key</strong>
                      <span className="small muted">{fp ? <>ML-DSA-65 key <span className="mono">{shortAddr(fp, 8)}</span>. Download the backup and keep it private.</> : 'Generated locally with a secure random seed.'}</span>
                      {fp && <button className="link small" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', justifySelf: 'start' }} onClick={downloadBackup}>Download key backup</button>}
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={generateKey} disabled={!w.address}>{fp ? 'New key' : 'Generate key'}</button>
                  </div>
                  <div className={`signing-step ${signedOk ? 'done' : ''}`}>
                    <span className="idx">{signedOk ? <Check width={13} height={13} /> : 3}</span>
                    <div className="stack-sm" style={{ minWidth: 0 }}><strong>Sign the collection content</strong>
                      <span className="small muted">{root ? <>Content root <span className="mono">{shortAddr(root, 10)}</span></> : 'Connect a wallet to compute the content root.'}</span>
                      {pqSig && !signedOk && <span className="small" style={{ color: 'var(--warn-text)' }}>Details changed since you signed. Sign again.</span>}
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={signContent} disabled={!keys || !root || busy === 'pq'}>{busy === 'pq' && <span className="spinner" />}{signedOk ? 'Signed' : 'Sign'}</button>
                  </div>
                  <div className={`signing-step ${boundOk ? 'done' : ''}`}>
                    <span className="idx">{boundOk ? <Check width={13} height={13} /> : 4}</span>
                    <div className="stack-sm"><strong>Bind the key to your wallet</strong><span className="small muted">Your wallet signs a plain-text message. It costs nothing and sends no transaction.</span></div>
                    <button className="btn btn-secondary btn-sm" onClick={bindKey} disabled={!fp || !signedOk || busy === 'bind'}>{busy === 'bind' && <span className="spinner" />}{boundOk ? 'Bound' : 'Sign message'}</button>
                  </div>
                </div>
              </div>
              {signErr && <Alert kind="err">{signErr}</Alert>}
              {showErr && !stepValid(3) && <Alert kind="warn">Complete all four steps to continue.</Alert>}
              {!w.available.length && !w.address && <Alert>No Solana wallet detected in this browser. Install Phantom, Solflare or Backpack to sign.</Alert>}
            </div>
          )}

          {step === 4 && (
            <div className="stack">
              <div className="panel">
                <div className="table-wrap"><table className="table">
                  <tbody>
                    {[
                      ['Name', `${d.name} (${d.symbol})`, 0], ['URL', `/collections/${d.slug}`, 0], ['Creator', `${d.creator_name} · ${shortAddr(w.address, 6)}`, 0],
                      ['Cover', d.art_mode === 'upload' ? 'Uploaded image' : `Generative · ${d.art_style}`, 1], ['Traits', d.traits.filter(Boolean).join(', ') || '—', 1],
                      ['Price', `${sol(Number(d.mint_price_sol))} SOL`, 2], ['Supply', Number(d.supply).toLocaleString('en-US'), 2], ['Limit per wallet', d.per_wallet_limit, 2],
                      ['Mint opens', dateTime(new Date(d.mint_start).toISOString()), 2], ['Revival', d.campaign_opt_in ? 'Entered' : 'Not entered', 2],
                      ['Signature', signedOk && boundOk ? `ML-DSA-65 · key ${shortAddr(fp, 8)}` : 'Missing', 3],
                    ].map(([k, v, s]) => (
                      <tr key={k as string}><td className="muted" style={{ width: '32%' }}>{k}</td><td>{v}</td><td className="r"><button className="copy-btn" onClick={() => go(s as number)}>Edit</button></td></tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
              <p className="small muted">After launch, the collection is listed immediately. Changing signed details later requires a new signature.</p>
              {submitErr && <Alert kind="err">{submitErr}</Alert>}
            </div>
          )}

          <div className="wizard-actions">
            {step > 0 ? <button className="btn btn-secondary" onClick={() => go(step - 1)}>Back</button> : <span />}
            {step < 4
              ? <button className="btn btn-primary" onClick={() => go(step + 1)}>Continue</button>
              : <button className="btn btn-primary" onClick={launch} disabled={busy === 'launch' || !signedOk || !boundOk}>{busy === 'launch' && <span className="spinner" />}{busy === 'launch' ? 'Launching…' : 'Launch collection'}</button>}
          </div>
        </div>

        <aside className="wizard-preview" aria-label="Preview">
          <span className="xs muted">Preview</span>
          <div style={{ pointerEvents: 'none' }}><CollectionCard c={preview} /></div>
          <p className="xs muted">How your collection will appear in Explore.</p>
        </aside>
      </div>
    </div>
  );
}
