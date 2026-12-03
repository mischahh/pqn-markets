export function canonicalize(value: unknown): string;
export function coverDescriptor(c: Record<string, any>): string;
export function buildCommitment(c: Record<string, any>): Record<string, unknown> & { mint_start: string };
export const COMMIT_PREFIX: string;
export function bindingMessage(wallet: string, fingerprint: string): string;
