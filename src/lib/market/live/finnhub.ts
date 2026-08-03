/**
 * Finnhub adapter — US equities and ETFs.
 *
 * Opt-in: enabled only when `FINNHUB_API_KEY` is set. It is an official,
 * documented API with terms that permit this use, so when a key is present it
 * takes precedence over Yahoo for the symbols it covers. The free tier is
 * US-only, which is why the other classes never reach here.
 */

import type { LiveQuote } from './types';
import { PROVIDER_TIMEOUT_MS } from './types';
import { cached, fetchJson, DEFAULT_TTL_MS, stale } from './cache';
import { toFinnhubSymbol } from './symbols';

const BASE = 'https://finnhub.io/api/v1/quote';
const MAX_CONCURRENCY = 8;

/** `c` current, `pc` previous close, `o` open, `h` high, `l` low, `t` epoch seconds. */
interface FinnhubQuote {
  c?: number;
  d?: number;
  dp?: number;
  h?: number;
  l?: number;
  o?: number;
  pc?: number;
  t?: number;
}

export function finnhubEnabled(): boolean {
  return Boolean(process.env.FINNHUB_API_KEY);
}

async function fetchOne(symbol: string, token: string): Promise<LiveQuote | null> {
  const providerSymbol = toFinnhubSymbol(symbol);
  if (!providerSymbol) return null;

  const key = `finnhub:${providerSymbol}`;
  const url = `${BASE}?symbol=${encodeURIComponent(providerSymbol)}&token=${encodeURIComponent(token)}`;

  try {
    return await cached(key, DEFAULT_TTL_MS, async () => {
      const json = await fetchJson<FinnhubQuote>(url, PROVIDER_TIMEOUT_MS);
      // Finnhub answers 200 with c=0 for symbols outside the plan's coverage.
      if (typeof json.c !== 'number' || !Number.isFinite(json.c) || json.c <= 0) {
        throw new Error(`no coverage for ${providerSymbol}`);
      }
      const quote: LiveQuote = {
        symbol: symbol.toUpperCase(),
        price: json.c,
        previousClose: json.pc && json.pc > 0 ? json.pc : null,
        open: json.o && json.o > 0 ? json.o : null,
        dayHigh: json.h && json.h > 0 ? json.h : null,
        dayLow: json.l && json.l > 0 ? json.l : null,
        weekHigh52: null,
        weekLow52: null,
        volume: null,
        currency: 'USD',
        asOf: json.t ? json.t * 1000 : Date.now(),
        provider: 'finnhub',
      };
      return quote;
    });
  } catch {
    return stale<LiveQuote>(key) ?? null;
  }
}

export async function fetchFinnhubQuotes(symbols: string[]): Promise<LiveQuote[]> {
  const token = process.env.FINNHUB_API_KEY;
  if (!token) return [];

  const targets = symbols.filter((s) => toFinnhubSymbol(s) !== null);
  const out: LiveQuote[] = [];

  for (let i = 0; i < targets.length; i += MAX_CONCURRENCY) {
    const slice = targets.slice(i, i + MAX_CONCURRENCY);
    const settled = await Promise.all(slice.map((s) => fetchOne(s, token)));
    for (const quote of settled) if (quote) out.push(quote);
  }

  return out;
}
