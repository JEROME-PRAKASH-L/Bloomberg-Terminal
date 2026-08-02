import type { NextRequest } from 'next/server';
import type { AssetType, CountryCode } from '@/types/market';
import { getAllQuotes, getQuotes, getQuotesByType, mostActive, topGainers, topLosers } from '@/lib/market/quotes';
import { fail, ok, parseList, parseNumber } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/market/quotes
 *   ?symbols=AAPL,MSFT        explicit list
 *   ?type=stock|crypto|forex  all instruments of a class
 *   ?view=gainers|losers|active
 *   ?country=US|IN            filter movers by venue country
 *   ?limit=20
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const symbols = parseList(params.get('symbols'));
  const type = params.get('type') as AssetType | null;
  const view = params.get('view');
  const country = (params.get('country') as CountryCode | null) ?? undefined;
  const limit = parseNumber(params.get('limit')) ?? 25;

  try {
    if (symbols.length) {
      const quotes = getQuotes(symbols);
      if (!quotes.length) return fail('No matching instruments for the requested symbols.', 404);
      return ok(quotes, { count: quotes.length });
    }

    if (view) {
      const opts = { limit, country };
      const quotes =
        view === 'gainers' ? topGainers(opts) : view === 'losers' ? topLosers(opts) : view === 'active' ? mostActive(opts) : null;
      if (!quotes) return fail('Unknown view. Use gainers, losers or active.', 400);
      return ok(quotes, { count: quotes.length });
    }

    if (type) {
      const quotes = getQuotesByType(type).slice(0, limit);
      return ok(quotes, { count: quotes.length });
    }

    const all = getAllQuotes().slice(0, limit);
    return ok(all, { count: all.length });
  } catch (error) {
    return fail('Failed to build quotes.', 500, error instanceof Error ? error.message : undefined);
  }
}
