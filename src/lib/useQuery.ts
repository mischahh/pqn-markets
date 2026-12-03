import { useCallback, useEffect, useRef, useState } from 'react';

const cache = new Map<string, unknown>();

/** Minimal cached async loader. Keys identify results across pages. */
export function useQuery<T>(key: string | null, fn: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(() => (key ? (cache.get(key) as T | undefined) : undefined));
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState<boolean>(!!key && !cache.has(key));
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async () => {
    if (!key) return;
    setLoading(!cache.has(key));
    setError(null);
    try {
      const out = await fnRef.current();
      cache.set(key, out);
      setData(out);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (key && cache.has(key)) setData(cache.get(key) as T);
    run();
  }, [key, run]);

  return { data, error, loading, reload: run };
}

export function invalidate(prefix: string) {
  for (const k of cache.keys()) if (k.startsWith(prefix)) cache.delete(k);
}
