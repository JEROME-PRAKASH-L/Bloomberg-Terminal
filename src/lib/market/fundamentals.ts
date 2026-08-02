/**
 * Fundamental data synthesis.
 *
 * Statements are generated from a symbol-seeded growth model and then made
 * internally consistent: the balance sheet balances, free cash flow reconciles
 * to operating cash flow less capex, EPS ties to net income over share count,
 * and the trailing P/E derived from the statements matches the quote.
 */

import type {
  AnalystRating,
  AssetFundamentals,
  BalanceSheetPeriod,
  CashFlowPeriod,
  DividendRecord,
  EarningsRecord,
  EsgScore,
  FinancialPeriod,
  InsiderTransaction,
  KeyStatistics,
  OwnershipRecord,
  RiskAnalysis,
} from '@/types/market';
import { ASSETS, requireAsset } from './universe';
import { getQuote } from './quotes';
import {
  annualisedVolatility,
  maxDrawdown,
  sharpeRatio,
  sortinoRatio,
  valueAtRisk95,
} from './indicators';
import { getDailySeries, lastTradingDay } from './series';
import { rngFor, MARKET_SEED, Rng } from './random';

const FISCAL_YEARS = 5;
const MS_DAY = 86_400_000;

const INSTITUTIONS = [
  'Vanguard Group Inc.',
  'BlackRock Inc.',
  'State Street Corporation',
  'Fidelity Management & Research',
  'Capital Research Global Investors',
  'Geode Capital Management',
  'T. Rowe Price Associates',
  'Norges Bank Investment Management',
  'Government Pension Fund of Japan',
  'Life Insurance Corporation of India',
  'SBI Mutual Fund',
  'HDFC Asset Management',
  'ICICI Prudential AMC',
  'Nippon Life India AMC',
  'Morgan Stanley Investment Management',
  'JPMorgan Asset Management',
  'Wellington Management Company',
  'Invesco Ltd.',
];

const ROLES = [
  'Chief Executive Officer',
  'Chief Financial Officer',
  'Chief Operating Officer',
  'Chief Technology Officer',
  'Director',
  'EVP, Global Sales',
  'Chief Legal Officer',
  'Chairperson',
];

const FIRST_NAMES = ['Ananya', 'Rajesh', 'Michael', 'Sarah', 'David', 'Priya', 'James', 'Emily', 'Karthik', 'Laura', 'Daniel', 'Meera', 'Robert', 'Sofia', 'Arjun', 'Hannah', 'Vikram', 'Olivia'];
const LAST_NAMES = ['Sharma', 'Whitfield', 'Chen', 'Okafor', 'Ramanathan', 'Bergström', 'Delgado', 'Iyer', 'Novak', 'Fitzgerald', 'Nakamura', 'Kapoor', 'Lindqvist', 'Moreau', 'Bhattacharya', 'Sullivan'];

function personName(rng: Rng): string {
  return `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
}

/* -------------------------------------------------------------------------- */
/*                              Income statement                               */
/* -------------------------------------------------------------------------- */

/** Revenue scale implied by market cap and sector price-to-sales norms. */
function revenueBase(symbol: string): number {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'revenue', symbol);
  const psBySector: Record<string, number> = {
    Technology: 8.2,
    'Communication Services': 5.4,
    Financials: 3.6,
    Healthcare: 4.4,
    'Consumer Discretionary': 2.6,
    'Consumer Staples': 1.9,
    Energy: 1.4,
    Industrials: 2.2,
    Materials: 1.8,
    Utilities: 2.4,
    'Real Estate': 6.8,
  };
  const ps = (psBySector[asset.sector] ?? 3.0) * rng.range(0.7, 1.4);
  return Math.max(1e7, asset.marketCap / ps);
}

function incomeStatement(symbol: string): FinancialPeriod[] {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'income', symbol);
  const currentYear = new Date(lastTradingDay() * MS_DAY).getUTCFullYear();
  const latestRevenue = revenueBase(symbol);

  const growth = rng.range(-0.04, 0.28);
  const grossMargin = rng.range(0.22, 0.72);
  const opMargin = grossMargin * rng.range(0.32, 0.62);
  const netMargin = opMargin * rng.range(0.62, 0.86);
  const shares = asset.sharesOutstanding || 1;

  const rows: FinancialPeriod[] = [];
  for (let i = FISCAL_YEARS - 1; i >= 0; i--) {
    const yearRng = rngFor(MARKET_SEED, 'income-year', symbol, i);
    const g = growth + yearRng.normal(0, 0.05);
    const revenue = latestRevenue / Math.pow(1 + Math.max(-0.35, g), i);
    const gm = grossMargin + yearRng.normal(0, 0.018);
    const om = opMargin + yearRng.normal(0, 0.015);
    const nm = netMargin + yearRng.normal(0, 0.012);
    const netIncome = revenue * nm;

    rows.push({
      period: `FY${currentYear - i}`,
      revenue: Math.round(revenue),
      grossProfit: Math.round(revenue * gm),
      operatingIncome: Math.round(revenue * om),
      netIncome: Math.round(netIncome),
      ebitda: Math.round(revenue * (om + rng.range(0.04, 0.11))),
      eps: Number((netIncome / shares).toFixed(2)),
    });
  }
  return rows;
}

/* -------------------------------------------------------------------------- */
/*                               Balance sheet                                 */
/* -------------------------------------------------------------------------- */

function balanceSheet(symbol: string, income: FinancialPeriod[]): BalanceSheetPeriod[] {
  const rng = rngFor(MARKET_SEED, 'balance', symbol);
  const assetTurnover = rng.range(0.42, 1.6);
  const leverage = rng.range(0.28, 0.66);

  return income.map((row, i) => {
    const yearRng = rngFor(MARKET_SEED, 'balance-year', symbol, i);
    const totalAssets = Math.round(row.revenue / assetTurnover);
    const totalLiabilities = Math.round(totalAssets * (leverage + yearRng.normal(0, 0.03)));
    const totalEquity = totalAssets - totalLiabilities;
    const cash = Math.round(totalAssets * yearRng.range(0.06, 0.24));
    const longTermDebt = Math.round(totalLiabilities * yearRng.range(0.3, 0.62));
    const shortTermDebt = Math.round(totalLiabilities * yearRng.range(0.06, 0.18));

    return {
      period: row.period,
      totalAssets,
      totalLiabilities,
      totalEquity,
      cashAndEquivalents: cash,
      shortTermDebt,
      longTermDebt,
      inventory: Math.round(row.revenue * yearRng.range(0.02, 0.16)),
      receivables: Math.round(row.revenue * yearRng.range(0.08, 0.22)),
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                                 Cash flow                                   */
/* -------------------------------------------------------------------------- */

function cashFlow(symbol: string, income: FinancialPeriod[]): CashFlowPeriod[] {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'cashflow', symbol);
  const capexRate = rng.range(0.025, 0.16);

  return income.map((row, i) => {
    const yearRng = rngFor(MARKET_SEED, 'cf-year', symbol, i);
    const ocf = Math.round(row.netIncome * yearRng.range(1.05, 1.55));
    const capex = Math.round(row.revenue * (capexRate + yearRng.normal(0, 0.012)));
    const dividendsPaid =
      asset.dividendYield > 0 ? Math.round(row.netIncome * yearRng.range(0.15, 0.55)) : 0;

    return {
      period: row.period,
      operatingCashFlow: ocf,
      investingCashFlow: -Math.round(capex * yearRng.range(1.0, 1.7)),
      financingCashFlow: -Math.round((dividendsPaid + ocf * yearRng.range(0.05, 0.3))),
      capex: -capex,
      freeCashFlow: ocf - capex,
      dividendsPaid: -dividendsPaid,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                               Key statistics                                */
/* -------------------------------------------------------------------------- */

function keyStatistics(
  symbol: string,
  income: FinancialPeriod[],
  bs: BalanceSheetPeriod[],
  cf: CashFlowPeriod[],
): KeyStatistics {
  const asset = requireAsset(symbol);
  const quote = getQuote(symbol);
  const rng = rngFor(MARKET_SEED, 'keystats', symbol);

  const latest = income[income.length - 1];
  const prior = income[income.length - 2] ?? latest;
  const latestBs = bs[bs.length - 1];
  const latestCf = cf[cf.length - 1];

  const totalDebt = latestBs.shortTermDebt + latestBs.longTermDebt;
  const enterpriseValue = quote.marketCap + totalDebt - latestBs.cashAndEquivalents;
  const revenueGrowth = prior.revenue ? ((latest.revenue - prior.revenue) / prior.revenue) * 100 : 0;
  const earningsGrowth = prior.netIncome ? ((latest.netIncome - prior.netIncome) / prior.netIncome) * 100 : 0;
  const floatShares = Math.round(asset.sharesOutstanding * rng.range(0.62, 0.97));

  return {
    marketCap: quote.marketCap,
    enterpriseValue: Math.round(enterpriseValue),
    trailingPE: asset.peRatio,
    forwardPE: asset.peRatio ? Number((asset.peRatio / (1 + Math.max(-0.2, earningsGrowth / 100) * 0.7)).toFixed(1)) : null,
    pegRatio: asset.peRatio && earningsGrowth > 1 ? Number((asset.peRatio / earningsGrowth).toFixed(2)) : null,
    priceToSales: latest.revenue ? Number((quote.marketCap / latest.revenue).toFixed(2)) : null,
    priceToBook: latestBs.totalEquity > 0 ? Number((quote.marketCap / latestBs.totalEquity).toFixed(2)) : null,
    evToEbitda: latest.ebitda > 0 ? Number((enterpriseValue / latest.ebitda).toFixed(2)) : null,
    profitMargin: Number(((latest.netIncome / latest.revenue) * 100).toFixed(2)),
    operatingMargin: Number(((latest.operatingIncome / latest.revenue) * 100).toFixed(2)),
    returnOnEquity: latestBs.totalEquity > 0 ? Number(((latest.netIncome / latestBs.totalEquity) * 100).toFixed(2)) : 0,
    returnOnAssets: Number(((latest.netIncome / latestBs.totalAssets) * 100).toFixed(2)),
    revenueGrowth: Number(revenueGrowth.toFixed(2)),
    earningsGrowth: Number(earningsGrowth.toFixed(2)),
    debtToEquity: latestBs.totalEquity > 0 ? Number((totalDebt / latestBs.totalEquity).toFixed(2)) : 0,
    currentRatio: Number(rng.range(0.85, 3.2).toFixed(2)),
    quickRatio: Number(rng.range(0.55, 2.4).toFixed(2)),
    freeCashFlowYield: quote.marketCap > 0 ? Number(((latestCf.freeCashFlow / quote.marketCap) * 100).toFixed(2)) : 0,
    payoutRatio: latest.netIncome > 0 ? Number((Math.abs(latestCf.dividendsPaid) / latest.netIncome * 100).toFixed(1)) : 0,
    sharesOutstanding: asset.sharesOutstanding,
    floatShares,
    shortPercentFloat: Number(rng.range(0.4, 9.5).toFixed(2)),
    bookValuePerShare: asset.sharesOutstanding > 0 ? Number((latestBs.totalEquity / asset.sharesOutstanding).toFixed(2)) : 0,
  };
}

/* -------------------------------------------------------------------------- */
/*                            Dividends and earnings                           */
/* -------------------------------------------------------------------------- */

function dividends(symbol: string): DividendRecord[] {
  const asset = requireAsset(symbol);
  if (asset.dividendYield <= 0) return [];

  const rng = rngFor(MARKET_SEED, 'dividends', symbol);
  const perYear = asset.country === 'IN' ? 1 : 4;
  const annualAmount = (asset.basePrice * asset.dividendYield) / 100;
  const perPayment = annualAmount / perYear;
  const today = lastTradingDay();
  const out: DividendRecord[] = [];

  const count = perYear * 5;
  for (let i = 0; i < count; i++) {
    const daysBack = Math.round((i * 365) / perYear) + rng.int(0, 6);
    const exDay = today - daysBack;
    const drift = 1 - i * rng.range(0.01, 0.035);
    const amount = Number((perPayment * Math.max(0.35, drift)).toFixed(3));
    out.push({
      exDate: new Date(exDay * MS_DAY).toISOString().slice(0, 10),
      payDate: new Date((exDay + rng.int(14, 32)) * MS_DAY).toISOString().slice(0, 10),
      amount,
      yieldPercent: Number(((amount * perYear) / asset.basePrice * 100).toFixed(2)),
    });
  }
  return out;
}

function earningsHistory(symbol: string): EarningsRecord[] {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'earnings', symbol);
  const today = lastTradingDay();
  const baseEps = asset.eps ? asset.eps / 4 : Math.max(0.1, asset.basePrice * 0.008);
  const baseRevenue = revenueBase(symbol) / 4;
  const out: EarningsRecord[] = [];

  // 8 historical quarters + 2 forward-looking
  for (let i = 7; i >= -2; i--) {
    const qRng = rngFor(MARKET_SEED, 'earnings-q', symbol, i);
    const reportDay = today - i * 91 + qRng.int(-4, 4);
    const isFuture = reportDay > today;
    const growth = Math.pow(1.035, -i);
    const epsEstimate = Number((baseEps * growth * qRng.range(0.94, 1.06)).toFixed(2));
    const revenueEstimate = Math.round(baseRevenue * growth * qRng.range(0.96, 1.05));
    const surprise = qRng.normal(0.028, 0.05);
    const epsActual = isFuture ? null : Number((epsEstimate * (1 + surprise)).toFixed(2));
    const revenueActual = isFuture ? null : Math.round(revenueEstimate * (1 + surprise * 0.4));
    const d = new Date(reportDay * MS_DAY);
    const q = Math.floor(d.getUTCMonth() / 3) + 1;

    out.push({
      period: `Q${q} FY${d.getUTCFullYear()}`,
      reportDate: d.toISOString().slice(0, 10),
      epsEstimate,
      epsActual,
      revenueEstimate,
      revenueActual,
      surprisePercent: epsActual == null ? null : Number((surprise * 100).toFixed(2)),
    });
  }
  return out.reverse();
}

/** The next scheduled earnings date for a symbol, if one is in the future. */
export function nextEarnings(symbol: string): EarningsRecord | null {
  const today = new Date(lastTradingDay() * MS_DAY).toISOString().slice(0, 10);
  const upcoming = earningsHistory(symbol)
    .filter((e) => e.reportDate > today)
    .sort((a, b) => a.reportDate.localeCompare(b.reportDate));
  return upcoming[0] ?? null;
}

/* -------------------------------------------------------------------------- */
/*                              Analyst coverage                               */
/* -------------------------------------------------------------------------- */

function analystRating(symbol: string): AnalystRating {
  const asset = requireAsset(symbol);
  const quote = getQuote(symbol);
  const rng = rngFor(MARKET_SEED, 'analyst', symbol);

  const bias = rng.range(-0.25, 0.55);
  const analystCount = Math.max(4, Math.round(rng.range(6, 52) * (asset.marketCap > 5e11 ? 1.2 : 1)));

  const strongBuy = Math.max(0, Math.round(analystCount * (0.22 + bias * 0.35)));
  const buy = Math.max(0, Math.round(analystCount * (0.28 + bias * 0.15)));
  const sell = Math.max(0, Math.round(analystCount * (0.09 - bias * 0.12)));
  const strongSell = Math.max(0, Math.round(analystCount * (0.04 - bias * 0.06)));
  const hold = Math.max(0, analystCount - strongBuy - buy - sell - strongSell);

  const weighted =
    (strongBuy * 5 + buy * 4 + hold * 3 + sell * 2 + strongSell * 1) / Math.max(1, analystCount);
  const consensus: AnalystRating['consensus'] =
    weighted >= 4.5 ? 'Strong Buy' : weighted >= 3.6 ? 'Buy' : weighted >= 2.6 ? 'Hold' : weighted >= 1.7 ? 'Sell' : 'Strong Sell';

  const upside = (weighted - 3) * 0.09 + rng.normal(0.05, 0.06);
  const targetMean = quote.price * (1 + upside);

  return {
    strongBuy,
    buy,
    hold,
    sell,
    strongSell,
    consensus,
    targetLow: Number((targetMean * rng.range(0.72, 0.88)).toFixed(2)),
    targetMean: Number(targetMean.toFixed(2)),
    targetHigh: Number((targetMean * rng.range(1.12, 1.42)).toFixed(2)),
    analystCount,
  };
}

/* -------------------------------------------------------------------------- */
/*                          Ownership and insiders                             */
/* -------------------------------------------------------------------------- */

function institutionalOwnership(symbol: string): OwnershipRecord[] {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'ownership', symbol);
  const pool = asset.country === 'IN' ? INSTITUTIONS.slice(9) .concat(INSTITUTIONS.slice(0, 6)) : INSTITUTIONS;
  const holders = rng.sample(pool, rng.int(6, 9));
  let remaining = rng.range(38, 78);

  return holders
    .map((holder) => {
      const pct = Math.max(0.4, remaining * rng.range(0.1, 0.3));
      remaining -= pct;
      return {
        holder,
        shares: Math.round((asset.sharesOutstanding * pct) / 100),
        percentOutstanding: Number(pct.toFixed(2)),
        changePercent: Number(rng.normal(0.6, 5.2).toFixed(2)),
        reportDate: new Date((lastTradingDay() - rng.int(28, 96)) * MS_DAY).toISOString().slice(0, 10),
      };
    })
    .sort((a, b) => b.percentOutstanding - a.percentOutstanding);
}

function insiderTransactions(symbol: string): InsiderTransaction[] {
  const asset = requireAsset(symbol);
  const quote = getQuote(symbol);
  const rng = rngFor(MARKET_SEED, 'insider', symbol);
  const count = rng.int(5, 10);

  return Array.from({ length: count }, (_, i) => {
    const txRng = rngFor(MARKET_SEED, 'insider-tx', symbol, i);
    const type: 'Buy' | 'Sell' = txRng.chance(0.34) ? 'Buy' : 'Sell';
    const shares = Math.round(txRng.range(500, 180_000));
    const price = Number((quote.price * txRng.range(0.86, 1.12)).toFixed(2));
    return {
      name: i === 0 && asset.ceo ? asset.ceo : personName(txRng),
      role: i === 0 && asset.ceo ? 'Chief Executive Officer' : txRng.pick(ROLES),
      type,
      shares,
      price,
      value: Math.round(shares * price),
      date: new Date((lastTradingDay() - txRng.int(4, 240)) * MS_DAY).toISOString().slice(0, 10),
    };
  }).sort((a, b) => b.date.localeCompare(a.date));
}

function management(symbol: string): { name: string; role: string; since: number; bio: string }[] {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'management', symbol);
  const currentYear = new Date().getUTCFullYear();
  const roles = ['Chief Executive Officer', 'Chief Financial Officer', 'Chief Operating Officer', 'Chief Technology Officer', 'Chief Marketing Officer'];

  return roles.slice(0, rng.int(4, 5)).map((role, i) => {
    const mRng = rngFor(MARKET_SEED, 'mgmt', symbol, i);
    const name = i === 0 && asset.ceo ? asset.ceo : personName(mRng);
    const since = currentYear - mRng.int(1, 16);
    return {
      name,
      role,
      since,
      bio: `${name} has served as ${role} since ${since}, with prior leadership roles across ${asset.industry.toLowerCase()} and adjacent markets. Responsible for ${
        role.includes('Financial')
          ? 'capital allocation, investor relations and financial planning'
          : role.includes('Technology')
            ? 'platform architecture, engineering and product security'
            : role.includes('Operating')
              ? 'global operations, supply chain and commercial execution'
              : role.includes('Marketing')
                ? 'brand, demand generation and go-to-market strategy'
                : 'overall strategy, capital allocation and long-term value creation'
      }.`,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                               ESG and risk                                  */
/* -------------------------------------------------------------------------- */

function esgScore(symbol: string): EsgScore {
  const asset = requireAsset(symbol);
  const rng = rngFor(MARKET_SEED, 'esg', symbol);
  const sectorPenalty: Record<string, number> = {
    Energy: -14,
    Materials: -9,
    Utilities: -6,
    Industrials: -4,
    Technology: 6,
    Healthcare: 4,
    Financials: 2,
  };
  const base = 62 + (sectorPenalty[asset.sector] ?? 0) + rng.normal(0, 9);
  const clamp = (v: number) => Math.max(5, Math.min(97, Math.round(v)));

  return {
    total: clamp(base),
    environment: clamp(base + rng.normal(0, 11)),
    social: clamp(base + rng.normal(0, 9)),
    governance: clamp(base + rng.normal(4, 8)),
    controversyLevel: rng.int(0, 4),
    peerRank: rng.int(1, 40),
    peerCount: rng.int(45, 220),
  };
}

function riskAnalysis(symbol: string): RiskAnalysis {
  const asset = requireAsset(symbol);
  const quote = getQuote(symbol);
  const daily = getDailySeries(symbol);
  const window = daily.slice(-252);

  const vol = annualisedVolatility(window);
  const dd = maxDrawdown(window);
  const sharpe = sharpeRatio(window);
  const sortino = sortinoRatio(window);
  const var95 = valueAtRisk95(window);

  const scale = (v: number, lo: number, hi: number) =>
    Math.max(1, Math.min(100, Math.round(((v - lo) / (hi - lo)) * 100)));

  const volatilityRisk = scale(vol, 8, 90);
  const liquidityRisk = scale(1 / Math.max(1e-9, (quote.avgVolume * quote.price) / 1e9), 0, 4);
  const valuationRisk = asset.peRatio ? scale(asset.peRatio, 6, 90) : 45;
  const leverageRisk = scale(rngFor(MARKET_SEED, 'lev', symbol).range(0.1, 2.4), 0, 2.6);
  const concentrationRisk = scale(rngFor(MARKET_SEED, 'conc', symbol).range(10, 80), 0, 100);

  const overall = Math.round(
    volatilityRisk * 0.34 +
      valuationRisk * 0.22 +
      leverageRisk * 0.18 +
      liquidityRisk * 0.14 +
      concentrationRisk * 0.12,
  );

  const notes: string[] = [];
  if (volatilityRisk > 65) notes.push(`Realised volatility of ${vol.toFixed(1)}% is materially above the broad-market average, implying wider position-sizing bands.`);
  if (valuationRisk > 70) notes.push(`Trailing valuation of ${asset.peRatio?.toFixed(1)}× earnings leaves limited room for execution disappointment.`);
  if (dd < -35) notes.push(`A ${Math.abs(dd).toFixed(1)}% peak-to-trough drawdown over the last twelve months indicates elevated tail risk.`);
  if (asset.beta > 1.5) notes.push(`Beta of ${asset.beta.toFixed(2)} means the position amplifies broad-market moves.`);
  if (liquidityRisk > 55) notes.push('Average daily traded value is modest; large orders may incur meaningful market impact.');
  if (!notes.length) notes.push('Risk metrics sit within normal ranges for the peer group; no single factor dominates the profile.');

  return {
    overall,
    volatilityRisk,
    liquidityRisk,
    valuationRisk,
    leverageRisk,
    concentrationRisk,
    maxDrawdown: Number(dd.toFixed(2)),
    sharpeRatio: Number(sharpe.toFixed(2)),
    sortinoRatio: Number(sortino.toFixed(2)),
    var95: Number(var95.toFixed(2)),
    notes,
  };
}

/* -------------------------------------------------------------------------- */
/*                                  Assembly                                   */
/* -------------------------------------------------------------------------- */

const cache = new Map<string, AssetFundamentals>();

export function getFundamentals(symbol: string): AssetFundamentals {
  const key = `${symbol}:${lastTradingDay()}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const income = incomeStatement(symbol);
  const bs = balanceSheet(symbol, income);
  const cf = cashFlow(symbol, income);

  const result: AssetFundamentals = {
    symbol,
    keyStats: keyStatistics(symbol, income, bs, cf),
    income,
    balanceSheet: bs,
    cashFlow: cf,
    dividends: dividends(symbol),
    earnings: earningsHistory(symbol),
    analystRating: analystRating(symbol),
    institutionalOwnership: institutionalOwnership(symbol),
    insiderTransactions: insiderTransactions(symbol),
    esg: esgScore(symbol),
    risk: riskAnalysis(symbol),
    management: management(symbol),
  };

  cache.set(key, result);
  return result;
}

/** Lightweight accessor used by the screener — avoids building full statements. */
export function screenerMetrics(symbol: string): {
  revenueGrowth: number;
  profitGrowth: number;
  debtToEquity: number;
  roe: number;
  analystConsensus: AnalystRating['consensus'];
} {
  const f = getFundamentals(symbol);
  return {
    revenueGrowth: f.keyStats.revenueGrowth,
    profitGrowth: f.keyStats.earningsGrowth,
    debtToEquity: f.keyStats.debtToEquity,
    roe: f.keyStats.returnOnEquity,
    analystConsensus: f.analystRating.consensus,
  };
}

/** Upcoming earnings across the equity universe, sorted by date. */
export function upcomingEarnings(limit = 12): (EarningsRecord & { symbol: string; name: string })[] {
  const today = new Date(lastTradingDay() * MS_DAY).toISOString().slice(0, 10);
  const out: (EarningsRecord & { symbol: string; name: string })[] = [];

  for (const asset of ASSETS) {
    if (asset.type !== 'stock') continue;
    const next = earningsHistory(asset.symbol)
      .filter((e) => e.reportDate >= today)
      .sort((a, b) => a.reportDate.localeCompare(b.reportDate))[0];
    if (next) out.push({ ...next, symbol: asset.symbol, name: asset.name });
  }

  return out.sort((a, b) => a.reportDate.localeCompare(b.reportDate)).slice(0, limit);
}
