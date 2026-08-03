import type { NextRequest } from 'next/server';
import type { AnalystRating, AssetType, CountryCode, ScreenerFilters, Sector } from '@/types/market';
import { runScreener, SCREEN_PRESETS } from '@/lib/market/screener';
import { fail, ok, parseList, parseNumber } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/**
 * GET  /api/market/screener?preset=quality-growth
 * GET  /api/market/screener?countries=US&peMax=20&sortBy=marketCap
 * POST /api/market/screener  { ...ScreenerFilters }
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const presetId = params.get('preset');

  if (presetId) {
    const preset = SCREEN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return fail(`Unknown preset: ${presetId}`, 404);
    const { rows, total } = runScreener(preset.filters);
    return ok({ rows, total, preset: preset.name }, { count: rows.length }, 60);
  }

  const filters: ScreenerFilters = {
    query: params.get('query') ?? undefined,
    countries: parseList(params.get('countries')) as CountryCode[],
    exchanges: parseList(params.get('exchanges')),
    sectors: parseList(params.get('sectors')) as Sector[],
    types: parseList(params.get('types')) as AssetType[],
    priceMin: parseNumber(params.get('priceMin')),
    priceMax: parseNumber(params.get('priceMax')),
    marketCapMin: parseNumber(params.get('marketCapMin')),
    marketCapMax: parseNumber(params.get('marketCapMax')),
    volumeMin: parseNumber(params.get('volumeMin')),
    peMin: parseNumber(params.get('peMin')),
    peMax: parseNumber(params.get('peMax')),
    dividendYieldMin: parseNumber(params.get('dividendYieldMin')),
    revenueGrowthMin: parseNumber(params.get('revenueGrowthMin')),
    profitGrowthMin: parseNumber(params.get('profitGrowthMin')),
    debtToEquityMax: parseNumber(params.get('debtToEquityMax')),
    roeMin: parseNumber(params.get('roeMin')),
    rsiMin: parseNumber(params.get('rsiMin')),
    rsiMax: parseNumber(params.get('rsiMax')),
    maTrend: (params.get('maTrend') as ScreenerFilters['maTrend']) ?? undefined,
    perf52wMin: parseNumber(params.get('perf52wMin')),
    perf52wMax: parseNumber(params.get('perf52wMax')),
    analystRating: parseList(params.get('analystRating')) as AnalystRating['consensus'][],
    sortBy: params.get('sortBy') ?? undefined,
    sortDir: (params.get('sortDir') as 'asc' | 'desc') ?? undefined,
    limit: parseNumber(params.get('limit')),
  };

  try {
    const { rows, total } = runScreener(filters);
    return ok({ rows, total }, { count: rows.length }, 60);
  } catch (error) {
    return fail('Screener query failed.', 500, error instanceof Error ? error.message : undefined);
  }
}

export async function POST(request: NextRequest) {
  try {
    const filters = (await request.json()) as ScreenerFilters;
    const { rows, total } = runScreener(filters);
    return ok({ rows, total }, { count: rows.length }, 60);
  } catch (error) {
    return fail('Invalid filter payload.', 400, error instanceof Error ? error.message : undefined);
  }
}
