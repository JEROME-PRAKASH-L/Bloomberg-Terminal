/**
 * Live-data router.
 *
 * Symbols are dispatched to whichever provider serves their class best, then
 * the results are overlaid onto the simulated quotes. The overlay is the whole
 * design: the simulated quote is always present and always complete, so a
 * provider outage degrades the number's *accuracy*, never the page.
 *
 *   crypto            → CoinGecko   (whole class in one request, no key)
 *   forex             → Frankfurter (ECB fixings, one request, no key)
 *   US stocks / ETFs  → Finnhub when FINNHUB_API_KEY is set, else Yahoo
 *   everything else   → Yahoo       (indices, IN equities, commodities, yields)
 *
 * Fields a provider does not supply keep their simulated values, and every
 * figure derived from price — day change, market capitalisation, P/E — is
 * recomputed so the row stays internally consistent.
 */

import type { Quote } from '@/types/market';
import type { LiveQuote, QuoteSource } from './types';
import { LIVE_ENABLED } from './types';
import { getAsset } from '../universe';
import { roundPrice } from '../precision';
import { fetchYahooQuotes } from './yahoo';
import { fetchCoinGeckoQuotes } from './coingecko';
import { fetchFrankfurterQuotes } from './frankfurter';
import { fetchFinnhubQuotes, finnhubEnabled } from './finnhub';

export type { LiveQuote, QuoteSource } from './types';
export { LIVE_ENABLED } from './types';

/** Partition symbols by which provider should answer for them. */
function route(symbols: string[]): { yahoo: string[]; coingecko: string[]; fx: string[]; finnhub: string[] } {
  const yahoo: string[] = [];
  const coingecko: string[] = [];
  const fx: string[] = [];
  const finnhub: string[] = [];
  const useFinnhub = finnhubEnabled();

  for (const raw of symbols) {
    const symbol = raw.toUpperCase();
    const asset = getAsset(symbol);
    if (!asset) continue;

    if (asset.type === 'crypto') {
      coingecko.push(symbol);
    } else if (asset.type === 'forex') {
      // DXY is an index, not a pair, so Frankfurter cannot price it.
      if (symbol === 'DXY') yahoo.push(symbol);
      else fx.push(symbol);
    } else if (useFinnhub && (asset.type === 'stock' || asset.type === 'etf') && asset.country === 'US') {
      finnhub.push(symbol);
    } else {
      yahoo.push(symbol);
    }
  }

  return { yahoo, coingecko, fx, finnhub };
}

/** Fetch live quotes for as many of `symbols` as the providers can serve. */
export async function fetchLiveQuotes(symbols: string[]): Promise<Map<string, LiveQuote>> {
  const found = new Map<string, LiveQuote>();
  if (!LIVE_ENABLED || !symbols.length) return found;

  const { yahoo, coingecko, fx, finnhub } = route(symbols);

  // Providers are independent; one failing must not cancel the others.
  const results = await Promise.allSettled([
    fetchCoinGeckoQuotes(coingecko),
    fetchFrankfurterQuotes(fx),
    fetchFinnhubQuotes(finnhub),
    fetchYahooQuotes(yahoo),
  ]);

  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const quote of result.value) found.set(quote.symbol, quote);
  }

  // Symbols Finnhub declined (delisted, outside plan) still deserve an answer.
  if (finnhub.length) {
    const missed = finnhub.filter((s) => !found.has(s));
    if (missed.length) {
      try {
        for (const quote of await fetchYahooQuotes(missed)) found.set(quote.symbol, quote);
      } catch {
        // Simulated values stand.
      }
    }
  }

  return found;
}

/**
 * Overlay one live quote onto its simulated counterpart.
 *
 * Everything downstream of price is recomputed rather than carried over:
 * a real price beside a simulated market cap or a simulated P/E would be
 * exactly the kind of internal contradiction the terminal must not show.
 */
export function mergeLiveQuote(base: Quote, live: LiveQuote): Quote {
  const asset = getAsset(base.symbol);
  const price = roundPrice(base.symbol, live.price);

  // A day change is only meaningful when both sides come from the same source.
  // Subtracting the *simulated* close from a real price invents a move that
  // never happened — it is how USD/INR briefly reported "+15.6%". With no real
  // reference the honest answer is no change, not a fabricated one.
  //
  // Round the reference before deriving the change so the three figures the UI
  // prints — price, previous close, change — reconcile exactly.
  const previousClose =
    live.previousClose != null ? roundPrice(base.symbol, live.previousClose, price) : price;
  const change = price - previousClose;

  const dayHigh = Math.max(live.dayHigh ?? price, price);
  const dayLow = Math.min(live.dayLow ?? price, price);

  // Shares outstanding is the invariant; capitalisation follows the live price.
  const shares = asset && asset.basePrice > 0 ? asset.marketCap / asset.basePrice : 0;

  return {
    ...base,
    price,
    previousClose,
    change: Number(change.toFixed(6)),
    changePercent: previousClose ? Number(((change / previousClose) * 100).toFixed(2)) : 0,
    open: live.open != null ? roundPrice(base.symbol, live.open, price) : base.open,
    dayHigh: roundPrice(base.symbol, dayHigh, price),
    dayLow: roundPrice(base.symbol, dayLow, price),
    weekHigh52: live.weekHigh52 != null ? roundPrice(base.symbol, live.weekHigh52, price) : Math.max(base.weekHigh52, price),
    weekLow52: live.weekLow52 != null ? roundPrice(base.symbol, live.weekLow52, price) : Math.min(base.weekLow52, price),
    volume: live.volume ?? base.volume,
    marketCap: shares > 0 ? Math.round(shares * price) : base.marketCap,
    peRatio: base.eps && base.eps > 0 ? Number((price / base.eps).toFixed(1)) : null,
    updatedAt: live.asOf,
    source: 'live',
    provider: live.provider,
  };
}

/**
 * Overlay live data across a list of simulated quotes.
 * Returns the merged list plus the aggregate source for the response envelope.
 */
export async function applyLiveQuotes(
  quotes: Quote[],
): Promise<{ quotes: Quote[]; source: QuoteSource | 'mixed'; liveCount: number }> {
  if (!LIVE_ENABLED || !quotes.length) {
    return { quotes, source: 'simulated', liveCount: 0 };
  }

  let live: Map<string, LiveQuote>;
  try {
    live = await fetchLiveQuotes(quotes.map((q) => q.symbol));
  } catch {
    return { quotes, source: 'simulated', liveCount: 0 };
  }

  const merged = quotes.map((q) => {
    const hit = live.get(q.symbol.toUpperCase());
    return hit ? mergeLiveQuote(q, hit) : q;
  });

  const liveCount = merged.filter((q) => q.source === 'live').length;
  const source: QuoteSource | 'mixed' =
    liveCount === 0 ? 'simulated' : liveCount === merged.length ? 'live' : 'mixed';

  return { quotes: merged, source, liveCount };
}
