// Short-lived in-memory cache for public storefront data. Only resolved values
// are stored (never pending promises), which is safe to share across requests on
// Cloudflare Workers. Writes clear it on the instance that handled them; other
// instances catch up within TTL_MS.
const TTL_MS = 60_000;
const store = new Map<string, { value: unknown; expires: number }>();
let generation = 0;

export async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const startedAt = generation;
  const value = await load();
  // Don't keep a result that was read while a write was happening.
  if (startedAt === generation) store.set(key, { value, expires: Date.now() + TTL_MS });
  return value;
}

export function clearDataCache(): void {
  generation++;
  store.clear();
}
