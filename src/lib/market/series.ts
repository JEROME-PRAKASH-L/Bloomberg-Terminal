/**
 * Deterministic OHLCV series generation.
 *
 * Daily bars are produced by a seeded geometric Brownian motion with a
 * regime-switching volatility overlay, then affinely rescaled so the final
 * close lands exactly on the instrument's anchor price. That gives history
 * which *looks* organic while remaining perfectly reproducible — essential for
 * SSR/CSR parity and for reports that must match what the user saw on screen.
 */

import type { Candle, Timeframe } from '@/types/market';
import { requireAsset } from './universe';
import { rngFor, MARKET_SEED } from './random';

/** Trading days of daily history retained per instrument (~5 years). */
const DAILY_BARS = 1300;

/** Minutes per intraday bar for the 1D view. */
const INTRADAY_STEP_MIN = 5;

const MS_DAY = 86_400_000;

/* -------------------------------------------------------------------------- */
/*                             Market day arithmetic                           */
/* -------------------------------------------------------------------------- */

/** Epoch-day number in UTC. Stable across server and client. */
export function epochDay(d: Date = new Date()): number {
  return Math.floor(d.getTime() / MS_DAY);
}

export function isWeekend(day: number): boolean {
  // 1970-01-01 (day 0) was a Thursday → day % 7: 0=Thu,1=Fri,2=Sat,3=Sun
  const dow = ((day % 7) + 7) % 7;
  return dow === 2 || dow === 3;
}

/** The most recent trading day at or before `day`. */
export function lastTradingDay(day: number = epochDay()): number {
  let d = day;
  while (isWeekend(d)) d -= 1;
  return d;
}

/** Produce the last `count` trading-day epoch-day numbers ending at `end`. */
export function tradingDays(count: number, end: number = lastTradingDay()): number[] {
  const out: number[] = [];
  let d = end;
  while (out.length < count) {
    if (!isWeekend(d)) out.push(d);
    d -= 1;
  }
  return out.reverse();
}

/** The active market session date, as an ISO yyyy-MM-dd string. */
export function sessionDate(): string {
  return new Date(lastTradingDay() * MS_DAY).toISOString().slice(0, 10);
}

/* -------------------------------------------------------------------------- */
/*                              Daily bar generation                           */
/* -------------------------------------------------------------------------- */

interface SeriesCache {
  day: number;
  bars: Candle[];
}

const dailyCache = new Map<string, SeriesCache>();

/**
 * The anchor price for `symbol` on the current session. The universe's
 * `basePrice` is nudged by a session-seeded factor so that the "current" price
 * differs day to day without ever drifting far from the reference level.
 */
export function anchorPrice(symbol: string, day: number = lastTradingDay()): number {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'anchor', symbol, day);
  // Bounded random walk expressed as a deterministic function of the day.
  const wave =
    Math.sin(day / 37 + rng.range(0, 6.28)) * 0.05 +
    Math.sin(day / 11 + rng.range(0, 6.28)) * 0.025 +
    rng.normal(0, 0.012);
  const factor = 1 + wave * Math.min(2.2, asset.volatility * 3);
  return round(asset.basePrice * factor, asset.basePrice);
}

/** Sensible decimal precision for a price level. */
export function precisionFor(price: number): number {
  if (price >= 1000) return 2;
  if (price >= 100) return 2;
  if (price >= 10) return 3;
  if (price >= 1) return 4;
  if (price >= 0.01) return 5;
  return 8;
}

function round(value: number, reference: number): number {
  const p = precisionFor(reference);
  return Number(value.toFixed(p));
}

/**
 * Full daily history for an instrument. Memoised per (symbol, session-day).
 */
export function getDailySeries(symbol: string, day: number = lastTradingDay()): Candle[] {
  const key = `${symbol}:${day}`;
  const cached = dailyCache.get(key);
  if (cached && cached.day === day) return cached.bars;

  const asset = requireAsset(symbol);
  const days = tradingDays(DAILY_BARS, day);
  const rng = rngFor(MARKET_SEED, 'series', symbol);

  const dailyVol = asset.volatility / Math.sqrt(252);
  const dailyDrift = asset.drift / 252;

  // Regime overlay: volatility clusters, as in real markets.
  let regime = 1;
  const raw: number[] = [];
  let level = 1;
  for (let i = 0; i < days.length; i++) {
    if (i % 21 === 0) {
      regime = 0.55 + rng.float() * 1.15 + (rng.chance(0.08) ? 0.9 : 0);
    }
    const shock = rng.normal(0, 1) * dailyVol * regime;
    // occasional gap events
    const jump = rng.chance(0.006) ? rng.normal(0, dailyVol * 6) : 0;
    level *= Math.exp(dailyDrift - 0.5 * dailyVol * dailyVol + shock + jump);
    raw.push(level);
  }

  // Affine rescale so the last raw level maps exactly to the session anchor.
  const target = anchorPrice(symbol, day);
  const scale = target / raw[raw.length - 1];

  const bars: Candle[] = [];
  const baseVolume = volumeBaseline(symbol);

  for (let i = 0; i < days.length; i++) {
    const close = raw[i] * scale;
    const prevClose = i === 0 ? close / (1 + rng.normal(0, dailyVol)) : raw[i - 1] * scale;
    const barRng = rngFor(MARKET_SEED, 'bar', symbol, days[i]);
    const gap = barRng.normal(0, dailyVol * 0.35);
    const open = prevClose * (1 + gap);
    const spread = Math.abs(barRng.normal(0, 1)) * dailyVol * regimeAt(i) * close;
    const high = Math.max(open, close) + spread * barRng.range(0.25, 1);
    const low = Math.min(open, close) - spread * barRng.range(0.25, 1);
    const move = Math.abs(close - prevClose) / prevClose;
    const volume = Math.round(
      baseVolume * barRng.range(0.55, 1.55) * (1 + move * 18),
    );

    bars.push({
      t: days[i] * MS_DAY,
      o: round(open, target),
      h: round(Math.max(high, open, close), target),
      l: round(Math.max(0.0000001, Math.min(low, open, close)), target),
      c: round(close, target),
      v: Math.max(1, volume),
    });
  }

  // Deterministic helper: reproduces the regime multiplier for bar i.
  function regimeAt(i: number): number {
    const r = rngFor(MARKET_SEED, 'regime', symbol, Math.floor(i / 21));
    return 0.6 + r.float() * 1.0;
  }

  dailyCache.set(key, { day, bars });
  return bars;
}

/** Typical daily volume for an instrument, derived from cap and type. */
export function volumeBaseline(symbol: string): number {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'volume', symbol);
  switch (asset.type) {
    case 'crypto':
      return Math.max(1e5, (asset.marketCap / asset.basePrice) * rng.range(0.02, 0.09));
    case 'forex':
      return Math.round(rng.range(80_000, 900_000) * 1000);
    case 'commodity':
      return Math.round(rng.range(60_000, 480_000));
    case 'bond':
      return Math.round(rng.range(40_000, 260_000));
    case 'index':
      return Math.round(rng.range(200_000_000, 2_400_000_000));
    default: {
      const shares = asset.sharesOutstanding || 1e9;
      return Math.round(shares * rng.range(0.0012, 0.011));
    }
  }
}

/* -------------------------------------------------------------------------- */
/*                            Intraday bar generation                          */
/* -------------------------------------------------------------------------- */

const intradayCache = new Map<string, Candle[]>();

/**
 * Intraday 5-minute bars for a given trading day, walking from the previous
 * close to that day's close while respecting the day's high/low envelope.
 */
export function getIntradaySeries(symbol: string, day: number = lastTradingDay()): Candle[] {
  const key = `${symbol}:${day}`;
  const cached = intradayCache.get(key);
  if (cached) return cached;

  const asset = requireAsset(symbol);
  const daily = getDailySeries(symbol, day);
  const today = daily[daily.length - 1];
  const yesterday = daily[daily.length - 2] ?? today;

  const sessionMinutes = asset.type === 'crypto' || asset.type === 'forex' ? 24 * 60 : 390;
  const steps = Math.floor(sessionMinutes / INTRADAY_STEP_MIN);
  const startMs = day * MS_DAY + (asset.type === 'crypto' || asset.type === 'forex' ? 0 : 13.5 * 3600 * 1000);

  const rng = rngFor(MARKET_SEED, 'intraday', symbol, day);
  const stepVol = (asset.volatility / Math.sqrt(252)) / Math.sqrt(steps);

  // Brownian bridge from open to close so the series ends on the daily close.
  const path: number[] = [];
  let w = 0;
  const increments: number[] = [];
  for (let i = 0; i < steps; i++) increments.push(rng.normal(0, 1));
  for (let i = 0; i < steps; i++) {
    w += increments[i];
    path.push(w);
  }
  const wT = path[steps - 1] || 1;
  const logOpen = Math.log(today.o);
  const logClose = Math.log(today.c);

  const bars: Candle[] = [];
  const dayVolume = today.v;
  let prev = today.o;

  for (let i = 0; i < steps; i++) {
    const frac = (i + 1) / steps;
    const bridge = path[i] - frac * wT;
    const logPx = logOpen + frac * (logClose - logOpen) + bridge * stepVol * 3.2;
    const close = Math.exp(logPx);
    const open = prev;
    const wiggle = Math.abs(rng.normal(0, 1)) * stepVol * close * 1.4;
    const high = Math.max(open, close) + wiggle * rng.range(0.2, 1);
    const low = Math.min(open, close) - wiggle * rng.range(0.2, 1);
    // U-shaped intraday volume curve
    const shape = 1.6 - 1.25 * Math.sin(Math.PI * frac) + 0.5 * Math.pow(frac, 6);
    const volume = Math.round((dayVolume / steps) * shape * rng.range(0.6, 1.5));

    bars.push({
      t: startMs + i * INTRADAY_STEP_MIN * 60_000,
      o: round(open, today.c),
      h: round(Math.max(high, open, close), today.c),
      l: round(Math.min(low, open, close), today.c),
      c: round(close, today.c),
      v: Math.max(1, volume),
    });
    prev = close;
  }

  // Clamp the envelope so intraday extremes agree with the daily bar.
  const hi = Math.max(...bars.map((b) => b.h));
  const lo = Math.min(...bars.map((b) => b.l));
  if (hi > today.h || lo < today.l) {
    const scaleH = today.h / hi;
    const scaleL = lo > 0 ? today.l / lo : 1;
    for (const b of bars) {
      b.h = round(Math.min(b.h * scaleH, today.h), today.c);
      b.l = round(Math.max(b.l * scaleL, today.l), today.c);
      b.h = Math.max(b.h, b.o, b.c);
      b.l = Math.min(b.l, b.o, b.c);
    }
  }
  // yesterday's close is referenced for the gap; keep the value alive for
  // consumers that read the first bar's open.
  if (bars.length && yesterday) bars[0].o = today.o;

  intradayCache.set(key, bars);
  return bars;
}

/* -------------------------------------------------------------------------- */
/*                              Timeframe slicing                              */
/* -------------------------------------------------------------------------- */

export const TIMEFRAMES: Timeframe[] = ['1D', '5D', '1W', '1M', '3M', '6M', 'YTD', '1Y', '5Y', 'MAX'];

export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  '1D': '1 Day',
  '5D': '5 Days',
  '1W': '1 Week',
  '1M': '1 Month',
  '3M': '3 Months',
  '6M': '6 Months',
  YTD: 'Year to Date',
  '1Y': '1 Year',
  '5Y': '5 Years',
  MAX: 'Maximum',
};

/** Number of trading days a timeframe covers (null = intraday or calendar). */
function tradingDayCount(tf: Timeframe): number | null {
  switch (tf) {
    case '5D':
      return 5;
    case '1W':
      return 5;
    case '1M':
      return 22;
    case '3M':
      return 65;
    case '6M':
      return 130;
    case '1Y':
      return 252;
    case '5Y':
      return 1260;
    case 'MAX':
      return DAILY_BARS;
    default:
      return null;
  }
}

/**
 * Candles for a symbol over a timeframe. 1D returns intraday bars; 5D/1W
 * return concatenated intraday bars across sessions; everything else returns
 * daily bars.
 */
export function getSeries(symbol: string, timeframe: Timeframe): Candle[] {
  const day = lastTradingDay();

  if (timeframe === '1D') return getIntradaySeries(symbol, day);

  if (timeframe === '5D' || timeframe === '1W') {
    const days = tradingDays(5, day);
    return days.flatMap((d) => getIntradaySeries(symbol, d));
  }

  const daily = getDailySeries(symbol, day);

  if (timeframe === 'YTD') {
    const jan1 = Date.UTC(new Date(day * MS_DAY).getUTCFullYear(), 0, 1);
    return daily.filter((b) => b.t >= jan1);
  }

  const n = tradingDayCount(timeframe) ?? daily.length;
  return daily.slice(Math.max(0, daily.length - n));
}

/** Percentage change over a timeframe, using the first and last close. */
export function performanceOver(symbol: string, timeframe: Timeframe): number {
  const bars = getSeries(symbol, timeframe);
  if (bars.length < 2) return 0;
  const first = bars[0].c;
  const last = bars[bars.length - 1].c;
  return ((last - first) / first) * 100;
}

/** Rolling 52-week extremes from the daily series. */
export function fiftyTwoWeek(symbol: string): { high: number; low: number } {
  const daily = getDailySeries(symbol);
  const window = daily.slice(Math.max(0, daily.length - 252));
  return {
    high: Math.max(...window.map((b) => b.h)),
    low: Math.min(...window.map((b) => b.l)),
  };
}

/** Average daily volume over the trailing `n` sessions. */
export function averageVolume(symbol: string, n = 30): number {
  const daily = getDailySeries(symbol);
  const window = daily.slice(Math.max(0, daily.length - n));
  return Math.round(window.reduce((s, b) => s + b.v, 0) / window.length);
}

/** Clear memoised series — used by tests and the admin "recompute" action. */
export function clearSeriesCache(): void {
  dailyCache.clear();
  intradayCache.clear();
}
