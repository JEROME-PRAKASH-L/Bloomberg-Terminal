/**
 * Stock screener.
 *
 * Rows are built once per session and then filtered/sorted in memory. Every
 * filter maps to a real computed field — nothing here is decorative.
 */

import type { ScreenerFilters, ScreenerRow, AssetType } from '@/types/market';
import { ASSETS } from './universe';
import { getQuote } from './quotes';
import { getDailySeries, performanceOver, lastTradingDay } from './series';
import { rsi, sma } from './indicators';
import { screenerMetrics } from './fundamentals';

let cache: { day: number; rows: ScreenerRow[] } | null = null;

const SCREENABLE: AssetType[] = ['stock', 'etf'];

function buildRows(): ScreenerRow[] {
  return ASSETS.filter((a) => SCREENABLE.includes(a.type)).map((asset) => {
    const q = getQuote(asset.symbol);
    const daily = getDailySeries(asset.symbol);
    const closes = daily.map((b) => b.c);

    const rsiSeries = rsi(closes, 14);
    const sma50Series = sma(closes, 50);
    const sma200Series = sma(closes, 200);

    const last = <T,>(arr: (T | null)[], fallback: T): T => {
      for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return arr[i] as T;
      return fallback;
    };

    const m = screenerMetrics(asset.symbol);

    return {
      symbol: asset.symbol,
      name: asset.name,
      type: asset.type,
      exchange: asset.exchange,
      country: asset.country,
      sector: asset.sector,
      industry: asset.industry,
      price: q.price,
      changePercent: q.changePercent,
      volume: q.volume,
      marketCap: q.marketCap,
      peRatio: asset.peRatio,
      dividendYield: asset.dividendYield,
      revenueGrowth: m.revenueGrowth,
      profitGrowth: m.profitGrowth,
      debtToEquity: m.debtToEquity,
      roe: m.roe,
      rsi14: Number(last(rsiSeries, 50).toFixed(1)),
      sma50: Number(last(sma50Series, q.price).toFixed(2)),
      sma200: Number(last(sma200Series, q.price).toFixed(2)),
      perf52w: Number(performanceOver(asset.symbol, '1Y').toFixed(2)),
      analystConsensus: m.analystConsensus,
      currency: asset.currency,
    };
  });
}

export function getScreenerRows(): ScreenerRow[] {
  const day = lastTradingDay();
  if (cache && cache.day === day) return cache.rows;
  const rows = buildRows();
  cache = { day, rows };
  return rows;
}

const SORTABLE: Record<string, (r: ScreenerRow) => number | string> = {
  symbol: (r) => r.symbol,
  name: (r) => r.name,
  price: (r) => r.price,
  changePercent: (r) => r.changePercent,
  volume: (r) => r.volume,
  marketCap: (r) => r.marketCap,
  peRatio: (r) => r.peRatio ?? Number.MAX_SAFE_INTEGER,
  dividendYield: (r) => r.dividendYield,
  revenueGrowth: (r) => r.revenueGrowth,
  profitGrowth: (r) => r.profitGrowth,
  debtToEquity: (r) => r.debtToEquity,
  roe: (r) => r.roe,
  rsi14: (r) => r.rsi14,
  perf52w: (r) => r.perf52w,
  sector: (r) => r.sector,
  country: (r) => r.country,
};

export function runScreener(filters: ScreenerFilters = {}): { rows: ScreenerRow[]; total: number } {
  let rows = getScreenerRows();

  if (filters.query) {
    const q = filters.query.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.symbol.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.industry.toLowerCase().includes(q),
    );
  }
  if (filters.types?.length) rows = rows.filter((r) => filters.types!.includes(r.type));
  if (filters.countries?.length) rows = rows.filter((r) => filters.countries!.includes(r.country));
  if (filters.exchanges?.length) rows = rows.filter((r) => filters.exchanges!.includes(r.exchange));
  if (filters.sectors?.length) rows = rows.filter((r) => filters.sectors!.includes(r.sector));
  if (filters.industries?.length) rows = rows.filter((r) => filters.industries!.includes(r.industry));

  if (filters.priceMin != null) rows = rows.filter((r) => r.price >= filters.priceMin!);
  if (filters.priceMax != null) rows = rows.filter((r) => r.price <= filters.priceMax!);
  if (filters.marketCapMin != null) rows = rows.filter((r) => r.marketCap >= filters.marketCapMin!);
  if (filters.marketCapMax != null) rows = rows.filter((r) => r.marketCap <= filters.marketCapMax!);
  if (filters.volumeMin != null) rows = rows.filter((r) => r.volume >= filters.volumeMin!);

  if (filters.peMin != null) rows = rows.filter((r) => r.peRatio != null && r.peRatio >= filters.peMin!);
  if (filters.peMax != null) rows = rows.filter((r) => r.peRatio != null && r.peRatio <= filters.peMax!);
  if (filters.dividendYieldMin != null) rows = rows.filter((r) => r.dividendYield >= filters.dividendYieldMin!);
  if (filters.dividendYieldMax != null) rows = rows.filter((r) => r.dividendYield <= filters.dividendYieldMax!);

  if (filters.revenueGrowthMin != null) rows = rows.filter((r) => r.revenueGrowth >= filters.revenueGrowthMin!);
  if (filters.profitGrowthMin != null) rows = rows.filter((r) => r.profitGrowth >= filters.profitGrowthMin!);
  if (filters.debtToEquityMax != null) rows = rows.filter((r) => r.debtToEquity <= filters.debtToEquityMax!);
  if (filters.roeMin != null) rows = rows.filter((r) => r.roe >= filters.roeMin!);

  if (filters.rsiMin != null) rows = rows.filter((r) => r.rsi14 >= filters.rsiMin!);
  if (filters.rsiMax != null) rows = rows.filter((r) => r.rsi14 <= filters.rsiMax!);

  if (filters.maTrend) {
    rows = rows.filter((r) => {
      switch (filters.maTrend) {
        case 'above-sma50':
          return r.price > r.sma50;
        case 'below-sma50':
          return r.price < r.sma50;
        case 'above-sma200':
          return r.price > r.sma200;
        case 'below-sma200':
          return r.price < r.sma200;
        case 'golden-cross':
          return r.sma50 > r.sma200;
        case 'death-cross':
          return r.sma50 < r.sma200;
        default:
          return true;
      }
    });
  }

  if (filters.perf52wMin != null) rows = rows.filter((r) => r.perf52w >= filters.perf52wMin!);
  if (filters.perf52wMax != null) rows = rows.filter((r) => r.perf52w <= filters.perf52wMax!);
  if (filters.analystRating?.length) rows = rows.filter((r) => filters.analystRating!.includes(r.analystConsensus));

  const total = rows.length;

  const sortKey = filters.sortBy ?? 'marketCap';
  const accessor = SORTABLE[sortKey] ?? SORTABLE.marketCap;
  const dir = filters.sortDir === 'asc' ? 1 : -1;
  rows = [...rows].sort((a, b) => {
    const av = accessor(a);
    const bv = accessor(b);
    if (typeof av === 'string' || typeof bv === 'string') {
      return String(av).localeCompare(String(bv)) * dir;
    }
    return (av - bv) * dir;
  });

  if (filters.limit) rows = rows.slice(0, filters.limit);
  return { rows, total };
}

/** Curated presets shown as one-click screens in the UI. */
export interface ScreenPreset {
  id: string;
  name: string;
  description: string;
  filters: ScreenerFilters;
}

export const SCREEN_PRESETS: ScreenPreset[] = [
  {
    id: 'large-cap-value',
    name: 'Large-Cap Value',
    description: 'Mega-cap names trading below 20× earnings with a dividend',
    filters: { marketCapMin: 5e10, peMax: 20, dividendYieldMin: 0.5, sortBy: 'marketCap', sortDir: 'desc' },
  },
  {
    id: 'quality-growth',
    name: 'Quality Growth',
    description: 'Double-digit revenue growth with high return on equity and low leverage',
    filters: { revenueGrowthMin: 10, roeMin: 15, debtToEquityMax: 1.2, sortBy: 'revenueGrowth', sortDir: 'desc' },
  },
  {
    id: 'dividend-income',
    name: 'Dividend Income',
    description: 'Yields above 2.5% with manageable debt levels',
    filters: { dividendYieldMin: 2.5, debtToEquityMax: 1.8, sortBy: 'dividendYield', sortDir: 'desc' },
  },
  {
    id: 'oversold-rebound',
    name: 'Oversold Candidates',
    description: 'RSI below 35 while still trading above the 200-day average',
    filters: { rsiMax: 35, maTrend: 'above-sma200', sortBy: 'rsi14', sortDir: 'asc' },
  },
  {
    id: 'momentum-leaders',
    name: 'Momentum Leaders',
    description: 'Strong 52-week performance confirmed by a golden cross',
    filters: { perf52wMin: 20, maTrend: 'golden-cross', sortBy: 'perf52w', sortDir: 'desc' },
  },
  {
    id: 'india-large-cap',
    name: 'India Large-Cap',
    description: 'NSE-listed names ranked by market capitalisation',
    filters: { countries: ['IN'], sortBy: 'marketCap', sortDir: 'desc' },
  },
  {
    id: 'us-tech',
    name: 'US Technology',
    description: 'US-listed technology names sorted by performance',
    filters: { countries: ['US'], sectors: ['Technology'], sortBy: 'changePercent', sortDir: 'desc' },
  },
  {
    id: 'analyst-favourites',
    name: 'Analyst Favourites',
    description: 'Consensus Strong Buy with positive earnings growth',
    filters: { analystRating: ['Strong Buy'], profitGrowthMin: 0, sortBy: 'marketCap', sortDir: 'desc' },
  },
];

/** Column definitions shared by the screener table and CSV export. */
export interface ScreenerColumn {
  key: keyof ScreenerRow;
  label: string;
  align: 'left' | 'right';
  format: 'text' | 'price' | 'percent' | 'compact' | 'number' | 'multiple';
  width?: string;
  defaultVisible: boolean;
}

export const SCREENER_COLUMNS: ScreenerColumn[] = [
  { key: 'symbol', label: 'Symbol', align: 'left', format: 'text', width: '110px', defaultVisible: true },
  { key: 'name', label: 'Name', align: 'left', format: 'text', width: '220px', defaultVisible: true },
  { key: 'price', label: 'Price', align: 'right', format: 'price', defaultVisible: true },
  { key: 'changePercent', label: 'Chg %', align: 'right', format: 'percent', defaultVisible: true },
  { key: 'marketCap', label: 'Mkt Cap', align: 'right', format: 'compact', defaultVisible: true },
  { key: 'volume', label: 'Volume', align: 'right', format: 'compact', defaultVisible: true },
  { key: 'peRatio', label: 'P/E', align: 'right', format: 'multiple', defaultVisible: true },
  { key: 'dividendYield', label: 'Div Yld', align: 'right', format: 'percent', defaultVisible: true },
  { key: 'revenueGrowth', label: 'Rev Gr', align: 'right', format: 'percent', defaultVisible: true },
  { key: 'profitGrowth', label: 'Profit Gr', align: 'right', format: 'percent', defaultVisible: false },
  { key: 'roe', label: 'ROE', align: 'right', format: 'percent', defaultVisible: true },
  { key: 'debtToEquity', label: 'D/E', align: 'right', format: 'number', defaultVisible: false },
  { key: 'rsi14', label: 'RSI', align: 'right', format: 'number', defaultVisible: true },
  { key: 'perf52w', label: '52W Perf', align: 'right', format: 'percent', defaultVisible: true },
  { key: 'analystConsensus', label: 'Rating', align: 'left', format: 'text', defaultVisible: true },
  { key: 'sector', label: 'Sector', align: 'left', format: 'text', defaultVisible: false },
  { key: 'exchange', label: 'Exchange', align: 'left', format: 'text', defaultVisible: false },
];
