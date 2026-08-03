import type { NextRequest } from 'next/server';
import type { Timeframe } from '@/types/market';
import { getAsset } from '@/lib/market/universe';
import { getSeries, TIMEFRAMES } from '@/lib/market/series';
import { technicalSnapshot } from '@/lib/market/indicators';
import { fail, ok } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/market/history?symbol=AAPL&timeframe=1Y&indicators=true
 * Returns OHLCV bars and, optionally, the aggregate technical snapshot.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const symbol = params.get('symbol')?.toUpperCase();
  const timeframe = (params.get('timeframe') ?? '1Y') as Timeframe;
  const withIndicators = params.get('indicators') === 'true';

  if (!symbol) return fail('A symbol query parameter is required.', 400);
  if (!getAsset(symbol)) return fail(`Unknown symbol: ${symbol}`, 404);
  if (!TIMEFRAMES.includes(timeframe)) {
    return fail(`Unsupported timeframe. Use one of: ${TIMEFRAMES.join(', ')}`, 400);
  }

  try {
    const candles = getSeries(symbol, timeframe);
    return ok(
      {
        symbol,
        timeframe,
        candles,
        technical: withIndicators ? technicalSnapshot(getSeries(symbol, '1Y')) : undefined,
      },
      { count: candles.length },
      60,
    );
  } catch (error) {
    return fail('Failed to build price history.', 500, error instanceof Error ? error.message : undefined);
  }
}
