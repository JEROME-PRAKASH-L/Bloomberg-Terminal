/**
 * Quote assembly and market-session logic.
 *
 * `getQuote` is deterministic for a given session day, which keeps SSR output
 * stable. The client-side tick simulator (`useMarketTicker`) layers small
 * random walks on top after hydration to create the "live" feel.
 */

import type {
  AssetType,
  BondYield,
  CountryCode,
  MarketBreadth,
  MarketOverview,
  MarketStatus,
  Quote,
  SectorPerformance,
  Sector,
  SentimentGauge,
  EconomicIndicator,
  HeatmapNode,
} from '@/types/market';
import {
  ASSETS,
  getAsset,
  requireAsset,
  getAssetsByType,
  EQUITY_SYMBOLS,
  SECTORS,
} from './universe';
import {
  averageVolume,
  fiftyTwoWeek,
  getDailySeries,
  lastTradingDay,
  performanceOver,
} from './series';
import { rngFor, MARKET_SEED } from './random';

/* -------------------------------------------------------------------------- */
/*                               Market sessions                               */
/* -------------------------------------------------------------------------- */

interface SessionWindow {
  /** Minutes from UTC midnight. */
  openMin: number;
  closeMin: number;
  preMin?: number;
  afterMin?: number;
  /** Days of week (0=Sun..6=Sat) the venue trades. */
  days: number[];
  label: string;
  tz: string;
}

const SESSIONS: Record<string, SessionWindow> = {
  // US cash equities: 09:30–16:00 ET ≈ 13:30–20:00 UTC
  NASDAQ: { openMin: 810, closeMin: 1200, preMin: 480, afterMin: 1440, days: [1, 2, 3, 4, 5], label: 'New York', tz: 'America/New_York' },
  NYSE: { openMin: 810, closeMin: 1200, preMin: 480, afterMin: 1440, days: [1, 2, 3, 4, 5], label: 'New York', tz: 'America/New_York' },
  NYSEARCA: { openMin: 810, closeMin: 1200, preMin: 480, afterMin: 1440, days: [1, 2, 3, 4, 5], label: 'New York', tz: 'America/New_York' },
  CBOE: { openMin: 810, closeMin: 1200, days: [1, 2, 3, 4, 5], label: 'Chicago', tz: 'America/Chicago' },
  // India: 09:15–15:30 IST ≈ 03:45–10:00 UTC
  NSE: { openMin: 225, closeMin: 600, preMin: 195, days: [1, 2, 3, 4, 5], label: 'Mumbai', tz: 'Asia/Kolkata' },
  BSE: { openMin: 225, closeMin: 600, preMin: 195, days: [1, 2, 3, 4, 5], label: 'Mumbai', tz: 'Asia/Kolkata' },
  LSE: { openMin: 480, closeMin: 990, days: [1, 2, 3, 4, 5], label: 'London', tz: 'Europe/London' },
  XETRA: { openMin: 480, closeMin: 990, days: [1, 2, 3, 4, 5], label: 'Frankfurt', tz: 'Europe/Berlin' },
  EURONEXT: { openMin: 480, closeMin: 990, days: [1, 2, 3, 4, 5], label: 'Paris', tz: 'Europe/Paris' },
  EUREX: { openMin: 480, closeMin: 990, days: [1, 2, 3, 4, 5], label: 'Frankfurt', tz: 'Europe/Berlin' },
  TSE: { openMin: 0, closeMin: 360, days: [1, 2, 3, 4, 5], label: 'Tokyo', tz: 'Asia/Tokyo' },
  HKEX: { openMin: 90, closeMin: 480, days: [1, 2, 3, 4, 5], label: 'Hong Kong', tz: 'Asia/Hong_Kong' },
  COMEX: { openMin: 0, closeMin: 1439, days: [0, 1, 2, 3, 4, 5], label: 'Globex', tz: 'America/New_York' },
  NYMEX: { openMin: 0, closeMin: 1439, days: [0, 1, 2, 3, 4, 5], label: 'Globex', tz: 'America/New_York' },
  CBOT: { openMin: 0, closeMin: 1439, days: [0, 1, 2, 3, 4, 5], label: 'Globex', tz: 'America/Chicago' },
  ICE: { openMin: 0, closeMin: 1439, days: [0, 1, 2, 3, 4, 5], label: 'ICE', tz: 'Europe/London' },
  LME: { openMin: 480, closeMin: 1080, days: [1, 2, 3, 4, 5], label: 'London', tz: 'Europe/London' },
  GOVT: { openMin: 780, closeMin: 1260, days: [1, 2, 3, 4, 5], label: 'OTC', tz: 'America/New_York' },
  FX: { openMin: 0, closeMin: 1439, days: [0, 1, 2, 3, 4, 5], label: '24×5', tz: 'UTC' },
  CRYPTO: { openMin: 0, closeMin: 1439, days: [0, 1, 2, 3, 4, 5, 6], label: '24×7', tz: 'UTC' },
};

export function sessionFor(exchange: string): SessionWindow {
  return SESSIONS[exchange] ?? SESSIONS.NYSE;
}

/** Current session state for an exchange, evaluated against real wall-clock UTC. */
export function marketStatus(exchange: string, now: Date = new Date()): MarketStatus {
  const s = sessionFor(exchange);
  const dow = now.getUTCDay();
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();

  if (!s.days.includes(dow)) return 'closed';
  if (minutes >= s.openMin && minutes < s.closeMin) return 'open';
  if (s.preMin != null && minutes >= s.preMin && minutes < s.openMin) return 'pre';
  if (s.afterMin != null && minutes >= s.closeMin && minutes < s.afterMin) return 'after';
  return 'closed';
}

export const MARKET_STATUS_LABEL: Record<MarketStatus, string> = {
  open: 'Open',
  closed: 'Closed',
  pre: 'Pre-Market',
  after: 'After Hours',
  holiday: 'Holiday',
};

export interface ExchangeClock {
  exchange: string;
  label: string;
  status: MarketStatus;
  tz: string;
}

export const CLOCK_EXCHANGES = ['NYSE', 'NASDAQ', 'NSE', 'LSE', 'TSE', 'HKEX', 'CRYPTO'];

export function exchangeClocks(now: Date = new Date()): ExchangeClock[] {
  return CLOCK_EXCHANGES.map((ex) => {
    const s = sessionFor(ex);
    return { exchange: ex, label: s.label, status: marketStatus(ex, now), tz: s.tz };
  });
}

/* -------------------------------------------------------------------------- */
/*                                   Quotes                                    */
/* -------------------------------------------------------------------------- */

const MS_DAY = 86_400_000;
const quoteCache = new Map<string, Quote>();

/**
 * Build a full quote for a symbol on the current session.
 *
 * `status` is the only field that reads wall-clock time, and it is rendered
 * client-side only (see `MarketStatusBadge`) so hydration stays clean.
 */
export function getQuote(symbol: string): Quote {
  const day = lastTradingDay();
  const key = `${symbol}:${day}`;
  const cached = quoteCache.get(key);
  if (cached) return cached;

  const asset = requireAsset(symbol);
  const daily = getDailySeries(symbol, day);
  const today = daily[daily.length - 1];
  const prev = daily[daily.length - 2] ?? today;
  const { high, low } = fiftyTwoWeek(symbol);

  const change = today.c - prev.c;
  const changePercent = prev.c === 0 ? 0 : (change / prev.c) * 100;

  const quote: Quote = {
    symbol: asset.symbol,
    name: asset.name,
    type: asset.type,
    exchange: asset.exchange,
    country: asset.country,
    currency: asset.currency,
    sector: asset.sector,
    price: today.c,
    change: Number(change.toFixed(6)),
    changePercent: Number(changePercent.toFixed(2)),
    open: today.o,
    previousClose: prev.c,
    dayHigh: today.h,
    dayLow: today.l,
    weekHigh52: Number(high.toFixed(4)),
    weekLow52: Number(low.toFixed(4)),
    volume: today.v,
    avgVolume: averageVolume(symbol, 30),
    marketCap: asset.marketCap > 0 ? Math.round((asset.marketCap / asset.basePrice) * today.c) : 0,
    // P/E is a market-derived ratio, not a stored fact: EPS is the reported
    // accounting figure and stays fixed between earnings, so the multiple has to
    // be recomputed against the live price. Pinning it to `asset.peRatio` (which
    // is anchored to `basePrice`) would let price ÷ EPS contradict the P/E shown
    // beside it once the session drifted away from the base.
    peRatio: asset.eps && asset.eps > 0 ? Number((today.c / asset.eps).toFixed(1)) : null,
    eps: asset.eps,
    dividendYield: asset.dividendYield,
    beta: asset.beta,
    status: 'closed',
    updatedAt: day * MS_DAY,
    source: 'simulated',
    provider: null,
  };

  quoteCache.set(key, quote);
  return quote;
}

export function getQuotes(symbols: string[]): Quote[] {
  return symbols
    .map((s) => (getAsset(s) ? getQuote(s) : null))
    .filter((q): q is Quote => q !== null);
}

export function getAllQuotes(): Quote[] {
  return ASSETS.map((a) => getQuote(a.symbol));
}

export function getQuotesByType(type: AssetType): Quote[] {
  return getAssetsByType(type).map((a) => getQuote(a.symbol));
}

/* -------------------------------------------------------------------------- */
/*                             Movers and rankings                             */
/* -------------------------------------------------------------------------- */

export interface MoverOptions {
  limit?: number;
  types?: AssetType[];
  country?: CountryCode;
}

function moverPool(opts: MoverOptions = {}): Quote[] {
  const types = opts.types ?? (['stock', 'etf'] as AssetType[]);
  return getAllQuotes().filter(
    (q) => types.includes(q.type) && (!opts.country || q.country === opts.country),
  );
}

export function topGainers(opts: MoverOptions = {}): Quote[] {
  return moverPool(opts)
    .filter((q) => q.changePercent > 0)
    .sort((a, b) => b.changePercent - a.changePercent)
    .slice(0, opts.limit ?? 10);
}

export function topLosers(opts: MoverOptions = {}): Quote[] {
  return moverPool(opts)
    .filter((q) => q.changePercent < 0)
    .sort((a, b) => a.changePercent - b.changePercent)
    .slice(0, opts.limit ?? 10);
}

export function mostActive(opts: MoverOptions = {}): Quote[] {
  return moverPool(opts)
    .sort((a, b) => b.volume * b.price - a.volume * a.price)
    .slice(0, opts.limit ?? 10);
}

/* -------------------------------------------------------------------------- */
/*                             Sectors and breadth                             */
/* -------------------------------------------------------------------------- */

const EQUITY_SECTORS: Sector[] = SECTORS.filter(
  (s) => !['Digital Assets', 'Currencies', 'Commodities', 'Fixed Income'].includes(s),
);

export function sectorPerformance(country?: CountryCode): SectorPerformance[] {
  const quotes = getAllQuotes().filter(
    (q) => (q.type === 'stock' || q.type === 'etf') && (!country || q.country === country),
  );

  return EQUITY_SECTORS.map((sector) => {
    const members = quotes.filter((q) => q.sector === sector);
    if (!members.length) {
      return {
        sector,
        changePercent: 0,
        marketCap: 0,
        advancers: 0,
        decliners: 0,
        volume: 0,
        leaders: [],
        laggards: [],
      };
    }
    const totalCap = members.reduce((s, q) => s + q.marketCap, 0);
    const weighted =
      totalCap > 0
        ? members.reduce((s, q) => s + q.changePercent * q.marketCap, 0) / totalCap
        : members.reduce((s, q) => s + q.changePercent, 0) / members.length;
    const sorted = [...members].sort((a, b) => b.changePercent - a.changePercent);

    return {
      sector,
      changePercent: Number(weighted.toFixed(2)),
      marketCap: totalCap,
      advancers: members.filter((q) => q.changePercent > 0).length,
      decliners: members.filter((q) => q.changePercent < 0).length,
      volume: members.reduce((s, q) => s + q.volume, 0),
      leaders: sorted.slice(0, 3).map((q) => q.symbol),
      laggards: sorted.slice(-3).reverse().map((q) => q.symbol),
    };
  }).sort((a, b) => b.changePercent - a.changePercent);
}

export function marketBreadth(country?: CountryCode): MarketBreadth {
  const quotes = getAllQuotes().filter(
    (q) => (q.type === 'stock' || q.type === 'etf') && (!country || q.country === country),
  );
  const advancers = quotes.filter((q) => q.changePercent > 0.05).length;
  const decliners = quotes.filter((q) => q.changePercent < -0.05).length;
  const unchanged = quotes.length - advancers - decliners;
  const newHighs = quotes.filter((q) => q.price >= q.weekHigh52 * 0.995).length;
  const newLows = quotes.filter((q) => q.price <= q.weekLow52 * 1.005).length;

  return {
    advancers,
    decliners,
    unchanged,
    newHighs,
    newLows,
    advanceDeclineRatio: decliners === 0 ? advancers : Number((advancers / decliners).toFixed(2)),
    totalVolume: quotes.reduce((s, q) => s + q.volume, 0),
  };
}

/* -------------------------------------------------------------------------- */
/*                          Fear & Greed style gauge                           */
/* -------------------------------------------------------------------------- */

function gaugeLabel(score: number): SentimentGauge['label'] {
  if (score < 25) return 'Extreme Fear';
  if (score < 45) return 'Fear';
  if (score < 56) return 'Neutral';
  if (score < 76) return 'Greed';
  return 'Extreme Greed';
}

/**
 * Composite market sentiment built from seven real sub-signals computed off the
 * simulated tape: breadth, momentum, volatility, safe-haven demand, junk-bond
 * proxy, put/call proxy and price strength.
 */
export function sentimentGauge(): SentimentGauge {
  const day = lastTradingDay();
  const breadth = marketBreadth();
  const spx = getQuote('SPX');
  const vix = getQuote('VIX');
  const gold = getQuote('XAUUSD');
  const us10y = getQuote('US10Y');

  const spxDaily = getDailySeries('SPX', day);
  const closes = spxDaily.map((b) => b.c);
  const last = closes[closes.length - 1];
  const sma125 = closes.slice(-125).reduce((a, b) => a + b, 0) / Math.min(125, closes.length);

  const clamp = (v: number) => Math.max(0, Math.min(100, v));

  const components = [
    {
      name: 'Market Momentum',
      score: clamp(50 + ((last - sma125) / sma125) * 500),
      description: 'S&P 500 versus its 125-day moving average',
    },
    {
      name: 'Market Breadth',
      score: clamp(
        50 + ((breadth.advancers - breadth.decliners) / Math.max(1, breadth.advancers + breadth.decliners)) * 90,
      ),
      description: 'Advancing versus declining issues across the universe',
    },
    {
      name: 'Price Strength',
      score: clamp(50 + ((breadth.newHighs - breadth.newLows) / Math.max(1, breadth.newHighs + breadth.newLows)) * 70),
      description: 'Stocks at 52-week highs versus 52-week lows',
    },
    {
      name: 'Volatility',
      score: clamp(100 - (vix.price - 10) * 4.2),
      description: 'Implied volatility relative to its long-run range',
    },
    {
      name: 'Safe Haven Demand',
      score: clamp(50 - (gold.changePercent - spx.changePercent) * 11),
      description: 'Equity returns relative to gold',
    },
    {
      name: 'Rates Pressure',
      score: clamp(50 - (us10y.change / Math.max(0.01, us10y.previousClose)) * 900),
      description: 'Direction of the 10-year benchmark yield',
    },
    {
      name: 'Put / Call Proxy',
      score: clamp(50 + spx.changePercent * 14 - (vix.changePercent > 0 ? 10 : -10)),
      description: 'Options-positioning proxy from index and volatility moves',
    },
  ].map((c) => ({ ...c, score: Math.round(c.score) }));

  const score = Math.round(components.reduce((s, c) => s + c.score, 0) / components.length);
  const hist = rngFor(MARKET_SEED, 'sentiment-history', day);

  return {
    score,
    label: gaugeLabel(score),
    previousClose: Math.round(clamp(score + hist.normal(0, 4))),
    weekAgo: Math.round(clamp(score + hist.normal(0, 9))),
    monthAgo: Math.round(clamp(score + hist.normal(0, 15))),
    components,
  };
}

/* -------------------------------------------------------------------------- */
/*                                    Bonds                                    */
/* -------------------------------------------------------------------------- */

const BOND_MATURITY: Record<string, string> = {
  US2Y: '2 Year',
  US5Y: '5 Year',
  US10Y: '10 Year',
  US30Y: '30 Year',
  IN10Y: '10 Year',
  DE10Y: '10 Year',
  GB10Y: '10 Year',
  JP10Y: '10 Year',
};

export function bondYields(): BondYield[] {
  return getAssetsByType('bond').map((a) => {
    const q = getQuote(a.symbol);
    return {
      symbol: a.symbol,
      name: a.name,
      country: a.country,
      maturity: BOND_MATURITY[a.symbol] ?? '10 Year',
      yield: q.price,
      change: Number(q.change.toFixed(3)),
      previous: q.previousClose,
    };
  });
}

/** 2s10s spread in basis points — the classic recession signal. */
export function yieldCurveSpread(): number {
  const two = getQuote('US2Y').price;
  const ten = getQuote('US10Y').price;
  return Number(((ten - two) * 100).toFixed(1));
}

/* -------------------------------------------------------------------------- */
/*                            Economic indicators                              */
/* -------------------------------------------------------------------------- */

interface IndicatorSeed {
  name: string;
  country: CountryCode;
  base: number;
  unit: string;
  drift: number;
}

const INDICATOR_SEEDS: IndicatorSeed[] = [
  { name: 'Fed Funds Rate', country: 'US', base: 5.25, unit: '%', drift: -0.35 },
  { name: 'CPI Inflation YoY', country: 'US', base: 2.9, unit: '%', drift: -0.2 },
  { name: 'Unemployment Rate', country: 'US', base: 4.2, unit: '%', drift: 0.1 },
  { name: 'GDP Growth QoQ', country: 'US', base: 2.8, unit: '%', drift: -0.15 },
  { name: 'ISM Manufacturing PMI', country: 'US', base: 47.8, unit: 'index', drift: 0.4 },
  { name: 'Consumer Sentiment', country: 'US', base: 67.9, unit: 'index', drift: 0.8 },
  { name: 'RBI Repo Rate', country: 'IN', base: 6.5, unit: '%', drift: -0.15 },
  { name: 'CPI Inflation YoY', country: 'IN', base: 4.8, unit: '%', drift: -0.25 },
  { name: 'GDP Growth YoY', country: 'IN', base: 7.2, unit: '%', drift: 0.1 },
  { name: 'Manufacturing PMI', country: 'IN', base: 58.1, unit: 'index', drift: 0.3 },
  { name: 'ECB Deposit Rate', country: 'EU', base: 3.5, unit: '%', drift: -0.3 },
  { name: 'HICP Inflation YoY', country: 'EU', base: 2.4, unit: '%', drift: -0.2 },
  { name: 'BoE Bank Rate', country: 'GB', base: 5.0, unit: '%', drift: -0.25 },
  { name: 'BoJ Policy Rate', country: 'JP', base: 0.25, unit: '%', drift: 0.1 },
];

export function economicIndicators(): EconomicIndicator[] {
  const day = lastTradingDay();
  return INDICATOR_SEEDS.map((seed) => {
    const rng = rngFor(MARKET_SEED, 'indicator', seed.name, seed.country, Math.floor(day / 30));
    const value = Number((seed.base + rng.normal(0, Math.abs(seed.base) * 0.045)).toFixed(2));
    const previous = Number((value - seed.drift / 4 + rng.normal(0, Math.abs(seed.base) * 0.02)).toFixed(2));
    const change = Number((value - previous).toFixed(2));
    const updated = new Date((day - rng.int(2, 26)) * MS_DAY).toISOString().slice(0, 10);
    return {
      name: seed.name,
      country: seed.country,
      value,
      unit: seed.unit,
      previous,
      change,
      updated,
      trend: change > 0.02 ? 'up' : change < -0.02 ? 'down' : 'flat',
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                                   Heatmap                                   */
/* -------------------------------------------------------------------------- */

export interface HeatmapFilters {
  country?: CountryCode;
  sector?: Sector;
  types?: AssetType[];
  minMarketCap?: number;
  timeframe?: '1D' | '1W' | '1M' | '3M' | 'YTD' | '1Y';
}

export function heatmapNodes(filters: HeatmapFilters = {}): HeatmapNode[] {
  const types = filters.types ?? (['stock'] as AssetType[]);
  return ASSETS.filter((a) => types.includes(a.type))
    .filter((a) => !filters.country || a.country === filters.country)
    .filter((a) => !filters.sector || a.sector === filters.sector)
    .filter((a) => !filters.minMarketCap || a.marketCap >= filters.minMarketCap)
    .map((a) => {
      const q = getQuote(a.symbol);
      const tf = filters.timeframe ?? '1D';
      const changePercent =
        tf === '1D' ? q.changePercent : Number(performanceOver(a.symbol, tf).toFixed(2));
      return {
        symbol: a.symbol,
        name: a.name,
        sector: a.sector,
        country: a.country,
        marketCap: q.marketCap,
        price: q.price,
        changePercent,
        volume: q.volume,
      };
    })
    .sort((a, b) => b.marketCap - a.marketCap);
}

/* -------------------------------------------------------------------------- */
/*                              Market overview                                */
/* -------------------------------------------------------------------------- */

export function marketOverview(country?: CountryCode): MarketOverview {
  const indexSymbols =
    country === 'IN'
      ? ['NIFTY', 'SENSEX', 'BANKNIFTY', 'SPX', 'NDX']
      : ['SPX', 'NDX', 'DJI', 'RUT', 'VIX', 'NIFTY', 'SENSEX', 'FTSE', 'DAX', 'N225', 'HSI'];

  return {
    indices: getQuotes(indexSymbols),
    gainers: topGainers({ limit: 10, country }),
    losers: topLosers({ limit: 10, country }),
    mostActive: mostActive({ limit: 10, country }),
    crypto: getQuotesByType('crypto').sort((a, b) => b.marketCap - a.marketCap).slice(0, 12),
    forex: getQuotesByType('forex'),
    commodities: getQuotesByType('commodity'),
    bonds: bondYields(),
    sectors: sectorPerformance(country),
    breadth: marketBreadth(country),
    sentiment: sentimentGauge(),
    indicators: economicIndicators(),
    updatedAt: lastTradingDay() * MS_DAY,
  };
}

/** Crypto market dominance table, derived from the crypto slice of the universe. */
export function cryptoDominance(): { symbol: string; name: string; dominance: number }[] {
  const cryptos = getQuotesByType('crypto');
  const total = cryptos.reduce((s, q) => s + q.marketCap, 0);
  return cryptos
    .map((q) => ({
      symbol: q.symbol,
      name: q.name,
      dominance: Number(((q.marketCap / total) * 100).toFixed(2)),
    }))
    .sort((a, b) => b.dominance - a.dominance);
}

/** Circulating supply implied by market cap ÷ price. */
export function circulatingSupply(symbol: string): number {
  const q = getQuote(symbol);
  return q.price > 0 ? Math.round(q.marketCap / q.price) : 0;
}

/** 24-hour notional turnover for a crypto asset. */
export function turnover24h(symbol: string): number {
  const q = getQuote(symbol);
  return Math.round(q.volume * q.price);
}

/** Equity universe symbols, used by the screener and heatmap. */
export const SCREENABLE_SYMBOLS = EQUITY_SYMBOLS;
