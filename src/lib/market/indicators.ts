/**
 * Technical indicator library.
 *
 * Pure functions over `Candle[]`. Every series returned is the same length as
 * the input with `null` in the warm-up region so charts align on the x-axis
 * without index gymnastics.
 */

import type {
  BollingerPoint,
  Candle,
  IndicatorPoint,
  MacdPoint,
  TechnicalSnapshot,
} from '@/types/market';

/* ------------------------------- Moving averages -------------------------- */

export function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function wma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i++) {
    let acc = 0;
    for (let j = 0; j < period; j++) acc += values[i - period + 1 + j] * (j + 1);
    out[i] = acc / denom;
  }
  return out;
}

/* ------------------------------------ RSI --------------------------------- */

export function rsi(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    const g = d > 0 ? d : 0;
    const l = d < 0 ? -d : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

/* ----------------------------------- MACD --------------------------------- */

export function macd(
  values: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9,
): { macd: (number | null)[]; signal: (number | null)[]; histogram: (number | null)[] } {
  const emaFast = ema(values, fast);
  const emaSlow = ema(values, slow);
  const line: (number | null)[] = values.map((_, i) =>
    emaFast[i] != null && emaSlow[i] != null ? (emaFast[i] as number) - (emaSlow[i] as number) : null,
  );

  const firstIdx = line.findIndex((v) => v != null);
  const compact = firstIdx === -1 ? [] : (line.slice(firstIdx) as number[]);
  const signalCompact = ema(compact, signalPeriod);

  const signal: (number | null)[] = new Array(values.length).fill(null);
  for (let i = 0; i < signalCompact.length; i++) signal[firstIdx + i] = signalCompact[i];

  const histogram: (number | null)[] = values.map((_, i) =>
    line[i] != null && signal[i] != null ? (line[i] as number) - (signal[i] as number) : null,
  );

  return { macd: line, signal, histogram };
}

/* -------------------------------- Bollinger ------------------------------- */

export function bollinger(
  values: number[],
  period = 20,
  stdDevMultiplier = 2,
): { upper: (number | null)[]; middle: (number | null)[]; lower: (number | null)[] } {
  const middle = sma(values, period);
  const upper: (number | null)[] = new Array(values.length).fill(null);
  const lower: (number | null)[] = new Array(values.length).fill(null);

  for (let i = period - 1; i < values.length; i++) {
    const win = values.slice(i - period + 1, i + 1);
    const mean = middle[i] as number;
    const variance = win.reduce((s, v) => s + (v - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    upper[i] = mean + stdDevMultiplier * sd;
    lower[i] = mean - stdDevMultiplier * sd;
  }
  return { upper, middle, lower };
}

/* ----------------------------------- ATR ---------------------------------- */

export function atr(candles: Candle[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length < period + 1) return out;

  const trs: number[] = [0];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prev = candles[i - 1];
    trs.push(Math.max(c.h - c.l, Math.abs(c.h - prev.c), Math.abs(c.l - prev.c)));
  }

  let prevAtr = trs.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out[period] = prevAtr;
  for (let i = period + 1; i < candles.length; i++) {
    prevAtr = (prevAtr * (period - 1) + trs[i]) / period;
    out[i] = prevAtr;
  }
  return out;
}

/* ----------------------------------- VWAP --------------------------------- */

export function vwap(candles: Candle[]): (number | null)[] {
  let cumPV = 0;
  let cumV = 0;
  return candles.map((c) => {
    const typical = (c.h + c.l + c.c) / 3;
    cumPV += typical * c.v;
    cumV += c.v;
    return cumV === 0 ? null : cumPV / cumV;
  });
}

/* ------------------------ Stochastic + OBV + Williams --------------------- */

export function stochastic(
  candles: Candle[],
  period = 14,
  smoothK = 3,
  smoothD = 3,
): { k: (number | null)[]; d: (number | null)[] } {
  const rawK: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    const win = candles.slice(i - period + 1, i + 1);
    const hh = Math.max(...win.map((c) => c.h));
    const ll = Math.min(...win.map((c) => c.l));
    rawK[i] = hh === ll ? 50 : ((candles[i].c - ll) / (hh - ll)) * 100;
  }
  const kVals = rawK.map((v) => v ?? 0);
  const k = sma(kVals, smoothK).map((v, i) => (rawK[i] == null ? null : v));
  const d = sma(k.map((v) => v ?? 0), smoothD).map((v, i) => (k[i] == null ? null : v));
  return { k, d };
}

export function obv(candles: Candle[]): number[] {
  const out: number[] = [0];
  for (let i = 1; i < candles.length; i++) {
    const prev = out[i - 1];
    if (candles[i].c > candles[i - 1].c) out.push(prev + candles[i].v);
    else if (candles[i].c < candles[i - 1].c) out.push(prev - candles[i].v);
    else out.push(prev);
  }
  return out;
}

/* --------------------------- Support / resistance ------------------------- */

/**
 * Fractal pivot detection with level clustering. Returns the most-tested
 * levels below (support) and above (resistance) the latest close.
 */
export function supportResistance(
  candles: Candle[],
  lookback = 3,
  maxLevels = 3,
): { support: number[]; resistance: number[] } {
  if (candles.length < lookback * 2 + 2) return { support: [], resistance: [] };

  const last = candles[candles.length - 1].c;
  const pivotHighs: number[] = [];
  const pivotLows: number[] = [];

  for (let i = lookback; i < candles.length - lookback; i++) {
    const win = candles.slice(i - lookback, i + lookback + 1);
    const c = candles[i];
    if (win.every((w) => c.h >= w.h)) pivotHighs.push(c.h);
    if (win.every((w) => c.l <= w.l)) pivotLows.push(c.l);
  }

  const cluster = (levels: number[]): { level: number; hits: number }[] => {
    const tolerance = last * 0.012;
    const groups: { level: number; hits: number }[] = [];
    for (const lv of levels.sort((a, b) => a - b)) {
      const g = groups.find((x) => Math.abs(x.level - lv) <= tolerance);
      if (g) {
        g.level = (g.level * g.hits + lv) / (g.hits + 1);
        g.hits += 1;
      } else {
        groups.push({ level: lv, hits: 1 });
      }
    }
    return groups;
  };

  const support = cluster(pivotLows.filter((l) => l < last))
    .sort((a, b) => b.hits - a.hits || b.level - a.level)
    .slice(0, maxLevels)
    .map((g) => g.level)
    .sort((a, b) => b - a);

  const resistance = cluster(pivotHighs.filter((h) => h > last))
    .sort((a, b) => b.hits - a.hits || a.level - b.level)
    .slice(0, maxLevels)
    .map((g) => g.level)
    .sort((a, b) => a - b);

  return { support, resistance };
}

/* ------------------------------ Chart adapters ---------------------------- */

export function toIndicatorPoints(candles: Candle[], values: (number | null)[]): IndicatorPoint[] {
  return candles.map((c, i) => ({ t: c.t, value: values[i] ?? null }));
}

export function macdPoints(candles: Candle[], fast = 12, slow = 26, signal = 9): MacdPoint[] {
  const closes = candles.map((c) => c.c);
  const m = macd(closes, fast, slow, signal);
  return candles.map((c, i) => ({
    t: c.t,
    macd: m.macd[i],
    signal: m.signal[i],
    histogram: m.histogram[i],
  }));
}

export function bollingerPoints(candles: Candle[], period = 20, mult = 2): BollingerPoint[] {
  const closes = candles.map((c) => c.c);
  const b = bollinger(closes, period, mult);
  return candles.map((c, i) => ({
    t: c.t,
    upper: b.upper[i],
    middle: b.middle[i],
    lower: b.lower[i],
  }));
}

/* ----------------------------- Aggregate snapshot ------------------------- */

const lastOf = (arr: (number | null)[]): number => {
  for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return arr[i] as number;
  return 0;
};

/**
 * Roll every indicator into one snapshot plus a Bloomberg-style aggregate
 * signal. Score ranges from -100 (strong sell) to +100 (strong buy).
 */
export function technicalSnapshot(candles: Candle[]): TechnicalSnapshot {
  const closes = candles.map((c) => c.c);
  const price = closes[closes.length - 1] ?? 0;

  const rsiSeries = rsi(closes, 14);
  const macdSeries = macd(closes);
  const boll = bollinger(closes, 20, 2);
  const atrSeries = atr(candles, 14);
  const { support, resistance } = supportResistance(candles, 4, 3);

  const rsi14 = lastOf(rsiSeries) || 50;
  const macdVal = lastOf(macdSeries.macd);
  const macdSig = lastOf(macdSeries.signal);
  const macdHist = lastOf(macdSeries.histogram);
  const sma20 = lastOf(sma(closes, 20)) || price;
  const sma50 = lastOf(sma(closes, 50)) || price;
  const sma200 = lastOf(sma(closes, 200)) || price;
  const ema12 = lastOf(ema(closes, 12)) || price;
  const ema26 = lastOf(ema(closes, 26)) || price;

  let score = 0;
  // Trend structure (price vs moving averages)
  score += price > sma20 ? 12 : -12;
  score += price > sma50 ? 16 : -16;
  score += price > sma200 ? 20 : -20;
  score += sma50 > sma200 ? 12 : -12;
  // Momentum
  score += macdVal > macdSig ? 14 : -14;
  score += macdHist > 0 ? 6 : -6;
  // Mean reversion
  if (rsi14 > 70) score -= 12;
  else if (rsi14 > 55) score += 10;
  else if (rsi14 < 30) score += 12;
  else if (rsi14 < 45) score -= 10;

  score = Math.max(-100, Math.min(100, score));

  const signal: TechnicalSnapshot['signal'] =
    score >= 55 ? 'strong-buy' : score >= 18 ? 'buy' : score <= -55 ? 'strong-sell' : score <= -18 ? 'sell' : 'neutral';

  return {
    rsi14,
    macd: macdVal,
    macdSignal: macdSig,
    macdHistogram: macdHist,
    sma20,
    sma50,
    sma200,
    ema12,
    ema26,
    atr14: lastOf(atrSeries),
    bollingerUpper: lastOf(boll.upper) || price,
    bollingerLower: lastOf(boll.lower) || price,
    support,
    resistance,
    signal,
    signalScore: Math.round(score),
  };
}

/* ------------------------------ Risk statistics --------------------------- */

export function dailyReturns(candles: Candle[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < candles.length; i++) out.push((candles[i].c - candles[i - 1].c) / candles[i - 1].c);
  return out;
}

export function annualisedVolatility(candles: Candle[]): number {
  const r = dailyReturns(candles);
  if (r.length < 2) return 0;
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const variance = r.reduce((s, v) => s + (v - mean) ** 2, 0) / (r.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252) * 100;
}

export function maxDrawdown(candles: Candle[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const c of candles) {
    peak = Math.max(peak, c.c);
    worst = Math.min(worst, (c.c - peak) / peak);
  }
  return worst * 100;
}

export function sharpeRatio(candles: Candle[], riskFreeAnnual = 0.04): number {
  const r = dailyReturns(candles);
  if (r.length < 2) return 0;
  const rf = riskFreeAnnual / 252;
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const sd = Math.sqrt(r.reduce((s, v) => s + (v - mean) ** 2, 0) / (r.length - 1));
  return sd === 0 ? 0 : ((mean - rf) / sd) * Math.sqrt(252);
}

export function sortinoRatio(candles: Candle[], riskFreeAnnual = 0.04): number {
  const r = dailyReturns(candles);
  if (r.length < 2) return 0;
  const rf = riskFreeAnnual / 252;
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const downside = r.filter((v) => v < rf);
  if (!downside.length) return 0;
  const dd = Math.sqrt(downside.reduce((s, v) => s + (v - rf) ** 2, 0) / downside.length);
  return dd === 0 ? 0 : ((mean - rf) / dd) * Math.sqrt(252);
}

/** Historical 95% one-day Value at Risk, expressed as a positive percentage. */
export function valueAtRisk95(candles: Candle[]): number {
  const r = dailyReturns(candles).sort((a, b) => a - b);
  if (!r.length) return 0;
  const idx = Math.max(0, Math.floor(r.length * 0.05) - 1);
  return Math.abs(r[idx]) * 100;
}

/** Pearson correlation between two return streams (aligned by index from the end). */
export function correlation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  const x = a.slice(a.length - n);
  const y = b.slice(b.length - n);
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (x[i] - mx) * (y[i] - my);
    dx += (x[i] - mx) ** 2;
    dy += (y[i] - my) ** 2;
  }
  return dx === 0 || dy === 0 ? 0 : num / Math.sqrt(dx * dy);
}
