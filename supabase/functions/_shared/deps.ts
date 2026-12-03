export { createClient } from 'npm:@supabase/supabase-js@2.120.0';
export { ml_dsa65 } from 'npm:@noble/post-quantum@0.7.1/ml-dsa.js';
export { ed25519 } from 'npm:@noble/curves@2.4.0/ed25519.js';
export { sha256 } from 'npm:@noble/hashes@2.4.0/sha2.js';
export { bytesToHex, utf8ToBytes, randomBytes } from 'npm:@noble/hashes@2.4.0/utils.js';
export { base58, base64 } from 'npm:@scure/base@2.4.0';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
