/**
 * Frankfurter adapter — foreign exchange.
 *
 * Publishes the ECB reference rates: no key, no quota, and one request covers
 * every pair in the universe. The rates are daily fixings rather than a
 * streaming interbank feed, so `asOf` carries the fixing date and callers can
 * label the figures honestly.
 *
 * DXY is a weighted index rather than a currency pair and has no counterpart
 * here; it stays with Yahoo.
 */

import type { LiveQuote } from './types';
import { PROVIDER_TIMEOUT_MS } from './types';
import { cached, fetchJson, stale } from './cache';
import { FX_PAIRS } from './symbols';

// Canonical host. The older `api.frankfurter.app` 301s here, and following that
// redirect fails behind some egress proxies — so address it directly.
const BASE = 'https://api.frankfurter.dev/v1';
/** Fixings publish once per business day; refetching faster serves no purpose. */
const FX_TTL_MS = 10 * 60 * 1000;

/**
 * A window of fixings rather than just the latest one.
 *
 * The day change has to be computed against the *previous fixing*. Falling back
 * to the simulated close would subtract a fabricated reference from a real rate
 * and present the result as a day move — which produced nonsense like USD/INR
 * "+15.6%". Two real fixings, or no change at all.
 */
interface TimeSeriesResponse {
  amount: number;
  base: string;
  start_date: string;
  end_date: string;
  rates: Record<string, Record<string, number>>;
}

/**
 * One USD-based table answers every pair: USD-quoted pairs read directly,
 * USD-based pairs invert, and crosses divide two USD rates.
 */
export async function fetchFrankfurterQuotes(symbols: string[]): Promise<LiveQuote[]> {
  const wanted = symbols.map((s) => s.toUpperCase()).filter((s) => FX_PAIRS[s]);
  if (!wanted.length) return [];

  const currencies = new Set<string>();
  for (const s of wanted) {
    currencies.add(FX_PAIRS[s].base);
    currencies.add(FX_PAIRS[s].quote);
  }
  currencies.delete('USD');

  const list = [...currencies].sort();
  const key = `frankfurter:${list.join(',')}`;

  // A ten-day window always spans at least two fixings, including over holidays.
  const end = new Date();
  const start = new Date(end.getTime() - 10 * 24 * 60 * 60 * 1000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const url = `${BASE}/${iso(start)}..${iso(end)}?from=USD&to=${encodeURIComponent(list.join(','))}`;

  let payload: TimeSeriesResponse | undefined;
  try {
    payload = await cached(key, FX_TTL_MS, () =>
      fetchJson<TimeSeriesResponse>(url, PROVIDER_TIMEOUT_MS),
    );
  } catch {
    payload = stale<TimeSeriesResponse>(key);
  }
  if (!payload?.rates) return [];

  const dates = Object.keys(payload.rates).sort();
  if (!dates.length) return [];
  const latestDate = dates[dates.length - 1];
  const priorDate = dates.length >= 2 ? dates[dates.length - 2] : null;

  /** Units of `currency` per 1 USD on a given fixing date. */
  const perUsd = (currency: string, date: string): number | null => {
    if (currency === 'USD') return 1;
    const rate = payload!.rates[date]?.[currency];
    return typeof rate === 'number' && Number.isFinite(rate) && rate > 0 ? rate : null;
  };

  /** Cross rate: quote units per 1 base unit, triangulated through USD. */
  const cross = (base: string, quote: string, date: string): number | null => {
    const b = perUsd(base, date);
    const q = perUsd(quote, date);
    if (b == null || q == null) return null;
    const value = q / b;
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  const asOf = Date.parse(`${latestDate}T00:00:00Z`) || Date.now();
  const out: LiveQuote[] = [];

  for (const symbol of wanted) {
    const { base, quote } = FX_PAIRS[symbol];
    const price = cross(base, quote, latestDate);
    if (price == null) continue;
    const previous = priorDate ? cross(base, quote, priorDate) : null;

    out.push({
      symbol,
      price: Number(price.toFixed(6)),
      previousClose: previous != null ? Number(previous.toFixed(6)) : null,
      open: null,
      dayHigh: null,
      dayLow: null,
      weekHigh52: null,
      weekLow52: null,
      volume: null,
      currency: quote,
      asOf,
      provider: 'frankfurter',
    });
  }

  return out;
}
