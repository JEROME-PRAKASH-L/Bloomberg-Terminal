import type { NextRequest } from 'next/server';
import type { AssetType, CountryCode, Quote } from '@/types/market';
import { getAllQuotes, getQuotes, getQuotesByType, mostActive, topGainers, topLosers } from '@/lib/market/quotes';
import { applyLiveQuotes } from '@/lib/market/live';
import { fail, ok, parseList, parseNumber } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/**
 * Movers are ranked on simulated figures before the live overlay is applied,
 * because ranking 136 instruments would mean fetching all of them on every
 * request. The rows returned still carry real prices; only the *selection* is
 * simulated. `?live=off` skips the overlay entirely.
 */
async function respond(quotes: Quote[], live: boolean) {
  if (!live) return ok(quotes, { count: quotes.length, source: 'simulated' });
  const result = await applyLiveQuotes(quotes);
  return ok(result.quotes, {
    count: result.quotes.length,
    source: result.source,
    liveCount: result.liveCount,
  });
}

/**
 * GET /api/market/quotes
 *   ?symbols=AAPL,MSFT        explicit list
 *   ?type=stock|crypto|forex  all instruments of a class
 *   ?view=gainers|losers|active
 *   ?country=US|IN            filter movers by venue country
 *   ?limit=20
 *   ?live=off                 bypass providers and return simulated figures
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const symbols = parseList(params.get('symbols'));
  const type = params.get('type') as AssetType | null;
  const view = params.get('view');
  const country = (params.get('country') as CountryCode | null) ?? undefined;
  const limit = parseNumber(params.get('limit')) ?? 25;
  const live = params.get('live') !== 'off';

  try {
    if (symbols.length) {
      const quotes = getQuotes(symbols);
      if (!quotes.length) return fail('No matching instruments for the requested symbols.', 404);
      return await respond(quotes, live);
    }

    if (view) {
      const opts = { limit, country };
      const quotes =
        view === 'gainers' ? topGainers(opts) : view === 'losers' ? topLosers(opts) : view === 'active' ? mostActive(opts) : null;
      if (!quotes) return fail('Unknown view. Use gainers, losers or active.', 400);
      return await respond(quotes, live);
    }

    if (type) {
      const quotes = getQuotesByType(type).slice(0, limit);
      return await respond(quotes, live);
    }

    const all = getAllQuotes().slice(0, limit);
    return await respond(all, live);
  } catch (error) {
    return fail('Failed to build quotes.', 500, error instanceof Error ? error.message : undefined);
  }
}
