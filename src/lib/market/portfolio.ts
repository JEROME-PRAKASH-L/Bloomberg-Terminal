/**
 * Portfolio analytics.
 *
 * Holdings are derived from the transaction ledger using average-cost basis,
 * which keeps realized P&L, dividend income and fees internally consistent with
 * whatever the user has entered. Nothing is stored pre-computed.
 */

import type {
  AllocationSlice,
  HoldingValuation,
  PerformancePoint,
  Portfolio,
  PortfolioSummary,
  Transaction,
} from '@/types/app';
import type { Candle } from '@/types/market';
import { getAsset } from './universe';
import { getQuote } from './quotes';
import { getDailySeries, lastTradingDay } from './series';
import { annualisedVolatility, maxDrawdown, sharpeRatio, correlation, dailyReturns } from './indicators';
import { COUNTRY_NAMES } from './universe';

const MS_DAY = 86_400_000;

/* -------------------------------------------------------------------------- */
/*                          Ledger → position rollup                           */
/* -------------------------------------------------------------------------- */

interface LedgerPosition {
  symbol: string;
  quantity: number;
  avgCost: number;
  realizedPL: number;
  dividendIncome: number;
  fees: number;
  firstDate: string;
}

/**
 * Replay the transaction ledger to derive current positions.
 *
 * Sells reduce quantity at the running average cost and book realized P&L;
 * average cost is unchanged by a sale, which is the standard treatment.
 */
export function replayLedger(transactions: Transaction[]): Map<string, LedgerPosition> {
  const positions = new Map<string, LedgerPosition>();
  const ordered = [...transactions].sort((a, b) => a.date.localeCompare(b.date));

  for (const tx of ordered) {
    if (tx.type === 'deposit' || tx.type === 'withdrawal') continue;

    let pos = positions.get(tx.symbol);
    if (!pos) {
      pos = {
        symbol: tx.symbol,
        quantity: 0,
        avgCost: 0,
        realizedPL: 0,
        dividendIncome: 0,
        fees: 0,
        firstDate: tx.date,
      };
      positions.set(tx.symbol, pos);
    }

    pos.fees += tx.fees ?? 0;

    switch (tx.type) {
      case 'buy': {
        const newQty = pos.quantity + tx.quantity;
        pos.avgCost = newQty === 0 ? 0 : (pos.avgCost * pos.quantity + tx.price * tx.quantity) / newQty;
        pos.quantity = newQty;
        break;
      }
      case 'sell': {
        const qty = Math.min(tx.quantity, pos.quantity);
        pos.realizedPL += (tx.price - pos.avgCost) * qty - (tx.fees ?? 0);
        pos.quantity -= qty;
        if (pos.quantity <= 1e-9) {
          pos.quantity = 0;
          pos.avgCost = 0;
        }
        break;
      }
      case 'dividend':
        pos.dividendIncome += tx.price * (tx.quantity || pos.quantity || 1);
        break;
      case 'split':
        // `price` carries the split ratio (e.g. 2 for a 2-for-1).
        if (tx.price > 0) {
          pos.quantity *= tx.price;
          pos.avgCost /= tx.price;
        }
        break;
    }
  }

  return positions;
}

/** Net cash movement from the ledger — deposits less withdrawals and trades. */
export function cashFromLedger(transactions: Transaction[], startingCash: number): number {
  let cash = startingCash;
  for (const tx of transactions) {
    switch (tx.type) {
      case 'deposit':
        cash += tx.price * (tx.quantity || 1);
        break;
      case 'withdrawal':
        cash -= tx.price * (tx.quantity || 1);
        break;
      case 'buy':
        cash -= tx.price * tx.quantity + (tx.fees ?? 0);
        break;
      case 'sell':
        cash += tx.price * tx.quantity - (tx.fees ?? 0);
        break;
      case 'dividend':
        cash += tx.price * (tx.quantity || 1);
        break;
    }
  }
  return cash;
}

/* -------------------------------------------------------------------------- */
/*                                 Valuation                                   */
/* -------------------------------------------------------------------------- */

function allocate(
  holdings: HoldingValuation[],
  keyOf: (h: HoldingValuation) => string,
): AllocationSlice[] {
  const total = holdings.reduce((s, h) => s + h.marketValue, 0);
  const map = new Map<string, { value: number; day: number }>();

  for (const h of holdings) {
    const key = keyOf(h);
    const cur = map.get(key) ?? { value: 0, day: 0 };
    cur.value += h.marketValue;
    cur.day += h.dayChange;
    map.set(key, cur);
  }

  return [...map.entries()]
    .map(([label, v]) => ({
      label,
      value: Number(v.value.toFixed(2)),
      percent: total > 0 ? Number(((v.value / total) * 100).toFixed(2)) : 0,
      changePercent:
        v.value - v.day !== 0 ? Number(((v.day / (v.value - v.day)) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.value - a.value);
}

/**
 * Full portfolio valuation: positions, allocation breakdowns and risk metrics.
 */
export function valuePortfolio(portfolio: Portfolio): PortfolioSummary {
  const positions = replayLedger(portfolio.transactions);

  // Explicit holdings that have no ledger history are still honoured — this is
  // the "quick add" path in the UI where the user enters a position directly.
  for (const h of portfolio.holdings) {
    if (!positions.has(h.symbol)) {
      positions.set(h.symbol, {
        symbol: h.symbol,
        quantity: h.quantity,
        avgCost: h.avgCost,
        realizedPL: 0,
        dividendIncome: 0,
        fees: h.fees ?? 0,
        firstDate: h.firstPurchaseDate,
      });
    }
  }

  const open = [...positions.values()].filter((p) => p.quantity > 1e-9);

  const holdings: HoldingValuation[] = open.map((p) => {
    const asset = getAsset(p.symbol);
    const quote = getQuote(p.symbol);
    const marketValue = p.quantity * quote.price;
    const costBasis = p.quantity * p.avgCost;
    const dayChange = p.quantity * quote.change;

    return {
      symbol: p.symbol,
      name: asset?.name ?? p.symbol,
      type: asset?.type ?? 'stock',
      sector: asset?.sector ?? 'Broad Market',
      country: asset?.country ?? 'US',
      currency: asset?.currency ?? 'USD',
      quantity: Number(p.quantity.toFixed(6)),
      avgCost: Number(p.avgCost.toFixed(4)),
      costBasis: Number(costBasis.toFixed(2)),
      price: quote.price,
      marketValue: Number(marketValue.toFixed(2)),
      dayChange: Number(dayChange.toFixed(2)),
      dayChangePercent: quote.changePercent,
      unrealizedPL: Number((marketValue - costBasis).toFixed(2)),
      unrealizedPLPercent: costBasis > 0 ? Number((((marketValue - costBasis) / costBasis) * 100).toFixed(2)) : 0,
      realizedPL: Number(p.realizedPL.toFixed(2)),
      dividendIncome: Number(p.dividendIncome.toFixed(2)),
      weight: 0,
      fees: Number(p.fees.toFixed(2)),
    };
  });

  const marketValue = holdings.reduce((s, h) => s + h.marketValue, 0);
  for (const h of holdings) {
    h.weight = marketValue > 0 ? Number(((h.marketValue / marketValue) * 100).toFixed(2)) : 0;
  }

  const totalInvested = holdings.reduce((s, h) => s + h.costBasis, 0);
  const dayChange = holdings.reduce((s, h) => s + h.dayChange, 0);
  const unrealizedPL = holdings.reduce((s, h) => s + h.unrealizedPL, 0);
  // Realized P&L must include fully-closed positions, which are not in `open`.
  const realizedPL = [...positions.values()].reduce((s, p) => s + p.realizedPL, 0);
  const dividendIncome = [...positions.values()].reduce((s, p) => s + p.dividendIncome, 0);
  const totalFees = [...positions.values()].reduce((s, p) => s + p.fees, 0);

  const cash = portfolio.cash;
  const totalValue = marketValue + cash;
  const prevValue = totalValue - dayChange;

  const sorted = [...holdings].sort((a, b) => b.unrealizedPLPercent - a.unrealizedPLPercent);
  const risk = portfolioRisk(holdings);

  return {
    portfolioId: portfolio.id,
    name: portfolio.name,
    baseCurrency: portfolio.baseCurrency,
    cash: Number(cash.toFixed(2)),
    totalInvested: Number(totalInvested.toFixed(2)),
    marketValue: Number(marketValue.toFixed(2)),
    totalValue: Number(totalValue.toFixed(2)),
    dayChange: Number(dayChange.toFixed(2)),
    dayChangePercent: prevValue > 0 ? Number(((dayChange / prevValue) * 100).toFixed(2)) : 0,
    totalPL: Number((unrealizedPL + realizedPL + dividendIncome).toFixed(2)),
    totalPLPercent:
      totalInvested > 0
        ? Number((((unrealizedPL + realizedPL + dividendIncome) / totalInvested) * 100).toFixed(2))
        : 0,
    realizedPL: Number(realizedPL.toFixed(2)),
    unrealizedPL: Number(unrealizedPL.toFixed(2)),
    dividendIncome: Number(dividendIncome.toFixed(2)),
    totalFees: Number(totalFees.toFixed(2)),
    riskScore: risk.score,
    volatility: risk.volatility,
    sharpe: risk.sharpe,
    beta: risk.beta,
    maxDrawdown: risk.maxDrawdown,
    diversification: risk.diversification,
    bestPerformer: sorted[0] ?? null,
    worstPerformer: sorted.length > 1 ? sorted[sorted.length - 1] : null,
    holdings: holdings.sort((a, b) => b.marketValue - a.marketValue),
    byAsset: allocate(holdings, (h) => h.symbol),
    bySector: allocate(holdings, (h) => h.sector),
    byCountry: allocate(holdings, (h) => COUNTRY_NAMES[h.country] ?? h.country),
    byType: allocate(holdings, (h) => h.type.toUpperCase()),
  };
}

/* -------------------------------------------------------------------------- */
/*                                    Risk                                     */
/* -------------------------------------------------------------------------- */

interface PortfolioRisk {
  score: number;
  volatility: number;
  sharpe: number;
  beta: number;
  maxDrawdown: number;
  diversification: number;
}

/**
 * Weighted portfolio risk. Volatility uses the weighted covariance of the
 * constituent return series rather than a naive weighted average, so genuine
 * diversification actually reduces the number.
 */
export function portfolioRisk(holdings: HoldingValuation[]): PortfolioRisk {
  if (!holdings.length) {
    return { score: 0, volatility: 0, sharpe: 0, beta: 0, maxDrawdown: 0, diversification: 0 };
  }

  const total = holdings.reduce((s, h) => s + h.marketValue, 0);
  if (total <= 0) {
    return { score: 0, volatility: 0, sharpe: 0, beta: 0, maxDrawdown: 0, diversification: 0 };
  }

  const weights = holdings.map((h) => h.marketValue / total);
  const seriesList = holdings.map((h) => getDailySeries(h.symbol).slice(-252));
  const returnsList = seriesList.map((s) => dailyReturns(s));
  const n = Math.min(...returnsList.map((r) => r.length));

  // Blend the aligned return streams into a synthetic portfolio return series.
  const blended: number[] = [];
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let k = 0; k < holdings.length; k++) {
      const stream = returnsList[k];
      r += weights[k] * stream[stream.length - n + i];
    }
    blended.push(r);
  }

  const mean = blended.reduce((a, b) => a + b, 0) / Math.max(1, blended.length);
  const variance =
    blended.length > 1
      ? blended.reduce((s, v) => s + (v - mean) ** 2, 0) / (blended.length - 1)
      : 0;
  const volatility = Math.sqrt(variance) * Math.sqrt(252) * 100;

  const rf = 0.04 / 252;
  const sd = Math.sqrt(variance);
  const sharpe = sd === 0 ? 0 : ((mean - rf) / sd) * Math.sqrt(252);

  // Synthetic equity curve for drawdown.
  let level = 100;
  const curve: Candle[] = blended.map((r, i) => {
    level *= 1 + r;
    return { t: i, o: level, h: level, l: level, c: level, v: 0 };
  });
  const dd = maxDrawdown(curve);

  const beta = holdings.reduce((s, h, i) => {
    const asset = getAsset(h.symbol);
    return s + weights[i] * (asset?.beta ?? 1);
  }, 0);

  // Herfindahl-based concentration → diversification score (0-100).
  const hhi = weights.reduce((s, w) => s + w * w, 0);
  const sectors = new Set(holdings.map((h) => h.sector)).size;
  const countries = new Set(holdings.map((h) => h.country)).size;
  const diversification = Math.round(
    Math.min(100, (1 - hhi) * 62 + Math.min(sectors, 8) * 3.4 + Math.min(countries, 5) * 2.2),
  );

  const score = Math.round(
    Math.max(
      1,
      Math.min(
        100,
        volatility * 1.35 + Math.abs(dd) * 0.55 + (beta - 1) * 14 + (100 - diversification) * 0.28,
      ),
    ),
  );

  return {
    score,
    volatility: Number(volatility.toFixed(2)),
    sharpe: Number(sharpe.toFixed(2)),
    beta: Number(beta.toFixed(2)),
    maxDrawdown: Number(dd.toFixed(2)),
    diversification,
  };
}

/* -------------------------------------------------------------------------- */
/*                            Performance history                              */
/* -------------------------------------------------------------------------- */

/**
 * Reconstruct the portfolio's value path by valuing the *current* positions
 * against each historical close, indexed alongside a benchmark. This is the
 * standard "time-weighted, constant-holdings" approximation used for quick
 * attribution views.
 */
export function performanceHistory(
  portfolio: Portfolio,
  days = 252,
  benchmarkSymbol = 'SPX',
): PerformancePoint[] {
  const summary = valuePortfolio(portfolio);
  if (!summary.holdings.length) return [];

  const seriesBySymbol = new Map<string, ReturnType<typeof getDailySeries>>();
  for (const h of summary.holdings) seriesBySymbol.set(h.symbol, getDailySeries(h.symbol));

  const benchmark = getDailySeries(benchmarkSymbol);
  const n = Math.min(days, benchmark.length, ...[...seriesBySymbol.values()].map((s) => s.length));
  if (n < 2) return [];

  const points: PerformancePoint[] = [];
  const benchBase = benchmark[benchmark.length - n].c;

  let portfolioBase = 0;
  for (const h of summary.holdings) {
    const s = seriesBySymbol.get(h.symbol)!;
    portfolioBase += h.quantity * s[s.length - n].c;
  }
  if (portfolioBase <= 0) return [];

  for (let i = 0; i < n; i++) {
    let value = 0;
    for (const h of summary.holdings) {
      const s = seriesBySymbol.get(h.symbol)!;
      value += h.quantity * s[s.length - n + i].c;
    }
    const b = benchmark[benchmark.length - n + i];
    points.push({
      t: b.t,
      portfolio: Number(((value / portfolioBase) * 100).toFixed(2)),
      benchmark: Number(((b.c / benchBase) * 100).toFixed(2)),
      invested: Number(((summary.totalInvested / portfolioBase) * 100).toFixed(2)),
    });
  }
  return points;
}

/** Correlation of each holding to the portfolio benchmark. */
export function benchmarkCorrelations(
  summary: PortfolioSummary,
  benchmarkSymbol = 'SPX',
): { symbol: string; correlation: number; beta: number }[] {
  const bench = dailyReturns(getDailySeries(benchmarkSymbol).slice(-252));
  return summary.holdings.map((h) => {
    const r = dailyReturns(getDailySeries(h.symbol).slice(-252));
    return {
      symbol: h.symbol,
      correlation: Number(correlation(r, bench).toFixed(2)),
      beta: getAsset(h.symbol)?.beta ?? 1,
    };
  });
}

/** Aggregate dividend income by symbol from the ledger. */
export function dividendHistory(portfolio: Portfolio): {
  symbol: string;
  name: string;
  total: number;
  count: number;
  last: string;
}[] {
  const map = new Map<string, { total: number; count: number; last: string }>();
  for (const tx of portfolio.transactions) {
    if (tx.type !== 'dividend') continue;
    const cur = map.get(tx.symbol) ?? { total: 0, count: 0, last: tx.date };
    cur.total += tx.price * (tx.quantity || 1);
    cur.count += 1;
    if (tx.date > cur.last) cur.last = tx.date;
    map.set(tx.symbol, cur);
  }
  return [...map.entries()]
    .map(([symbol, v]) => ({
      symbol,
      name: getAsset(symbol)?.name ?? symbol,
      total: Number(v.total.toFixed(2)),
      count: v.count,
      last: v.last,
    }))
    .sort((a, b) => b.total - a.total);
}

/** Annualised volatility of a single instrument — used in holdings tables. */
export function holdingVolatility(symbol: string): number {
  return Number(annualisedVolatility(getDailySeries(symbol).slice(-252)).toFixed(2));
}

/** Sharpe ratio of a single instrument. */
export function holdingSharpe(symbol: string): number {
  return Number(sharpeRatio(getDailySeries(symbol).slice(-252)).toFixed(2));
}

/** Today's session timestamp, exported for consistent "as of" labels. */
export function asOfTimestamp(): number {
  return lastTradingDay() * MS_DAY;
}
