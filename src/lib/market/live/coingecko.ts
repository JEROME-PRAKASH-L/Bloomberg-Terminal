/**
 * CoinGecko adapter — crypto.
 *
 * Preferred over Yahoo for digital assets because the entire class resolves in
 * a single request, the endpoint needs no key, and its 24-hour change is the
 * convention crypto is actually quoted on (there is no daily close to anchor to).
 */

import type { LiveQuote } from './types';
import { PROVIDER_TIMEOUT_MS } from './types';
import { cached, fetchJson, DEFAULT_TTL_MS, stale } from './cache';
import { COINGECKO_IDS, COINGECKO_SYMBOL_BY_ID } from './symbols';

const BASE = 'https://api.coingecko.com/api/v3/simple/price';

type SimplePrice = Record<
  string,
  { usd?: number; usd_24h_vol?: number; usd_24h_change?: number; last_updated_at?: number }
>;

export async function fetchCoinGeckoQuotes(symbols: string[]): Promise<LiveQuote[]> {
  const wanted = symbols.map((s) => s.toUpperCase()).filter((s) => COINGECKO_IDS[s]);
  if (!wanted.length) return [];

  const ids = wanted.map((s) => COINGECKO_IDS[s]);
  // Sorted so the cache key is independent of request ordering.
  const key = `coingecko:${[...ids].sort().join(',')}`;
  const url =
    `${BASE}?ids=${encodeURIComponent(ids.join(','))}` +
    '&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true&include_last_updated_at=true';

  let payload: SimplePrice | undefined;
  try {
    payload = await cached(key, DEFAULT_TTL_MS, () =>
      fetchJson<SimplePrice>(url, PROVIDER_TIMEOUT_MS),
    );
  } catch {
    payload = stale<SimplePrice>(key);
  }
  if (!payload) return [];

  const out: LiveQuote[] = [];
  for (const [id, row] of Object.entries(payload)) {
    const symbol = COINGECKO_SYMBOL_BY_ID[id];
    const price = row?.usd;
    if (!symbol || typeof price !== 'number' || !Number.isFinite(price)) continue;

    // CoinGecko reports a 24h percentage rather than a reference close, so the
    // implied close is reconstructed from it — keeping change and percent
    // mutually consistent instead of mixing a live price with a stale close.
    const changePercent = row.usd_24h_change ?? null;
    const previousClose =
      changePercent != null && changePercent !== -100 ? price / (1 + changePercent / 100) : null;

    out.push({
      symbol,
      price,
      previousClose,
      open: null,
      dayHigh: null,
      dayLow: null,
      weekHigh52: null,
      weekLow52: null,
      volume: row.usd_24h_vol != null ? Math.round(row.usd_24h_vol) : null,
      currency: 'USD',
      asOf: row.last_updated_at ? row.last_updated_at * 1000 : Date.now(),
      provider: 'coingecko',
    });
  }
  return out;
}
