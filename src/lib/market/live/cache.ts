/**
 * Process-local cache for upstream market data.
 *
 * Free provider tiers are rate-limited, and a busy dashboard can ask for the
 * same symbol from several widgets within the same second. Entries are served
 * for `ttlMs`, and concurrent misses for the same key share one in-flight
 * request rather than each issuing their own.
 *
 * This is deliberately per-instance. A serverless deployment runs several
 * instances and each keeps its own copy — that is fine for a read-through cache
 * over public prices, and it avoids taking a dependency on external state.
 */

interface Entry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, Entry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

/** Default freshness window. Short enough to feel live, long enough to stay inside free quotas. */
export const DEFAULT_TTL_MS = Number(process.env.MARKET_DATA_TTL_MS ?? 20_000);

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) return hit.value as T;

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = (async () => {
    try {
      const value = await load();
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      return value;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, promise);
  return promise;
}

/**
 * Last-known-good value for a key, ignoring expiry. Used when a provider fails
 * mid-session: a price from ninety seconds ago beats falling back to a
 * simulated figure that is wrong by tens of percent.
 */
export function stale<T>(key: string): T | undefined {
  return store.get(key)?.value as T | undefined;
}

export function writeStale<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

/** Bounded fetch. Providers that hang are treated as providers that failed. */
export async function fetchJson<T>(url: string, timeoutMs: number, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        // Some public endpoints reject requests without a conventional agent.
        'User-Agent': 'Mozilla/5.0 (compatible; FinSpherePro/1.0)',
        Accept: 'application/json',
        ...init?.headers,
      },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
