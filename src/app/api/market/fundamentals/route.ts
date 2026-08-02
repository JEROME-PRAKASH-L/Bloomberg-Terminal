import type { NextRequest } from 'next/server';
import { getAsset } from '@/lib/market/universe';
import { getFundamentals } from '@/lib/market/fundamentals';
import { fail, ok } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/** GET /api/market/fundamentals?symbol=AAPL — statements, ratios, coverage, risk. */
export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get('symbol')?.toUpperCase();
  if (!symbol) return fail('A symbol query parameter is required.', 400);

  const asset = getAsset(symbol);
  if (!asset) return fail(`Unknown symbol: ${symbol}`, 404);

  try {
    return ok({ profile: asset, fundamentals: getFundamentals(symbol) }, {}, 300);
  } catch (error) {
    return fail('Failed to build fundamentals.', 500, error instanceof Error ? error.message : undefined);
  }
}
