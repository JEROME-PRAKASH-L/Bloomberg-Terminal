/**
 * Yahoo Finance adapter.
 *
 * Only the public chart endpoint is usable — the batched quote endpoints now
 * answer `Unauthorized` without a session crumb. Chart is one request per
 * symbol, so this adapter is reserved for the classes no other provider covers
 * (equities, indices, ETFs, commodities, treasury yields); crypto and FX are
 * served in a single request each by CoinGecko and Frankfurter.
 *
 * Requests are capped by `MAX_CONCURRENCY` and cached, because the endpoint
 * rate-limits aggressively on a shared egress address.
 */

import type { LiveQuote } from './types';
import { PROVIDER_TIMEOUT_MS } from './types';
import { cached, fetchJson, DEFAULT_TTL_MS, stale } from './cache';
import { toYahooSymbol } from './symbols';

const BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';
const MAX_CONCURRENCY = 6;

interface ChartResponse {
  chart: {
    result:
      | {
          meta: {
            symbol: string;
            currency?: string;
            regularMarketPrice?: number;
            regularMarketTime?: number;
            regularMarketDayHigh?: number;
            regularMarketDayLow?: number;
            regularMarketVolume?: number;
            fiftyTwoWeekHigh?: number;
            fiftyTwoWeekLow?: number;
            chartPreviousClose?: number;
          };
          timestamp?: number[];
          indicators?: { quote?: { open?: (number | null)[]; close?: (number | null)[] }[] };
        }[]
      | null;
    error: unknown;
  };
}

/**
 * Five daily bars rather than one: `chartPreviousClose` on a 1-day range is not
 * reliably yesterday's close, and the day change is the number users check
 * first. Taking the prior bar's close from the series is unambiguous.
 */
async function fetchOne(symbol: string): Promise<LiveQuote | null> {
  const yahooSymbol = toYahooSymbol(symbol);
  if (!yahooSymbol) return null;

  const url = `${BASE}/${encodeURIComponent(yahooSymbol)}?range=5d&interval=1d`;
  const key = `yahoo:${yahooSymbol}`;

  try {
    return await cached(key, DEFAULT_TTL_MS, async () => {
      const json = await fetchJson<ChartResponse>(url, PROVIDER_TIMEOUT_MS);
      const result = json.chart?.result?.[0];
      const price = result?.meta?.regularMarketPrice;
      if (!result || typeof price !== 'number' || !Number.isFinite(price)) {
        throw new Error(`no price for ${yahooSymbol}`);
      }

      const meta = result.meta;
      const closes = (result.indicators?.quote?.[0]?.close ?? []).filter(
        (c): c is number => typeof c === 'number' && Number.isFinite(c),
      );
      const opens = (result.indicators?.quote?.[0]?.open ?? []).filter(
        (o): o is number => typeof o === 'number' && Number.isFinite(o),
      );
      // The final bar is today; the one before it is the previous session.
      const previousClose =
        closes.length >= 2 ? closes[closes.length - 2] : (meta.chartPreviousClose ?? null);

      const quote: LiveQuote = {
        symbol: symbol.toUpperCase(),
        price,
        previousClose,
        open: opens.length ? opens[opens.length - 1] : null,
        dayHigh: meta.regularMarketDayHigh ?? null,
        dayLow: meta.regularMarketDayLow ?? null,
        weekHigh52: meta.fiftyTwoWeekHigh ?? null,
        weekLow52: meta.fiftyTwoWeekLow ?? null,
        volume: meta.regularMarketVolume ?? null,
        currency: meta.currency ?? null,
        asOf: meta.regularMarketTime ? meta.regularMarketTime * 1000 : Date.now(),
        provider: 'yahoo',
      };
      return quote;
    });
  } catch {
    // A rate-limit or transient failure should not discard a good recent price.
    return stale<LiveQuote>(key) ?? null;
  }
}

/** Resolve as many of `symbols` as Yahoo can serve, bounded in flight. */
export async function fetchYahooQuotes(symbols: string[]): Promise<LiveQuote[]> {
  const targets = symbols.filter((s) => toYahooSymbol(s) !== null);
  const out: LiveQuote[] = [];

  for (let i = 0; i < targets.length; i += MAX_CONCURRENCY) {
    const slice = targets.slice(i, i + MAX_CONCURRENCY);
    const settled = await Promise.all(slice.map(fetchOne));
    for (const quote of settled) if (quote) out.push(quote);
  }

  return out;
}
