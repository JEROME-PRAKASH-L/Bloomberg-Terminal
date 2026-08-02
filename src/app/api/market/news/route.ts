import type { NextRequest } from 'next/server';
import type { NewsCategory, Sentiment } from '@/types/market';
import { getArticle, newsDigest, queryNews, trendingNews } from '@/lib/market/news';
import { fail, ok, parseList, parseNumber } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/market/news
 *   ?id=<articleId>                 single article
 *   ?view=trending                  trending stories
 *   ?view=digest                    AI-style aggregate summary
 *   ?query=&categories=&sentiments=&symbols=&sort=&limit=&offset=
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const id = params.get('id');
  const view = params.get('view');

  try {
    if (id) {
      const article = getArticle(id);
      if (!article) return fail(`Unknown article: ${id}`, 404);
      return ok(article, {}, 120);
    }

    if (view === 'trending') {
      const items = trendingNews(parseNumber(params.get('limit')) ?? 8);
      return ok(items, { count: items.length }, 60);
    }

    if (view === 'digest') {
      return ok({ digest: newsDigest() }, {}, 60);
    }

    const { items, total } = queryNews({
      query: params.get('query') ?? undefined,
      categories: parseList(params.get('categories')) as NewsCategory[],
      sentiments: parseList(params.get('sentiments')) as Sentiment[],
      symbols: parseList(params.get('symbols')),
      sort: (params.get('sort') as 'latest' | 'relevance' | 'trending') ?? 'latest',
      limit: parseNumber(params.get('limit')) ?? 24,
      offset: parseNumber(params.get('offset')) ?? 0,
    });

    return ok({ items, total }, { count: items.length }, 30);
  } catch (error) {
    return fail('News query failed.', 500, error instanceof Error ? error.message : undefined);
  }
}
