import type { NextRequest } from 'next/server';
import { search, type SearchResultKind } from '@/lib/market/search';
import { fail, ok, parseList, parseNumber } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/** GET /api/market/search?q=apple&limit=10&kinds=asset,news */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = params.get('q') ?? '';
  const limit = parseNumber(params.get('limit')) ?? 20;
  const kinds = parseList(params.get('kinds')) as SearchResultKind[];

  try {
    const results = search(query, { limit, kinds: kinds.length ? kinds : undefined });
    return ok(results, { count: results.length }, 30);
  } catch (error) {
    return fail('Search failed.', 500, error instanceof Error ? error.message : undefined);
  }
}
