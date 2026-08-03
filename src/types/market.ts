/**
 * Core domain types for the FinSphere Pro market intelligence platform.
 *
 * These types are the contract between the market data engine (`src/lib/market`),
 * the API layer (`src/app/api`), and every UI surface. They are intentionally
 * provider-agnostic so a live feed can be swapped in behind the same shape.
 */

export type AssetType =
  | 'stock'
  | 'etf'
  | 'index'
  | 'crypto'
  | 'forex'
  | 'commodity'
  | 'bond';

export type MarketStatus = 'open' | 'closed' | 'pre' | 'after' | 'holiday';

export type CountryCode = 'US' | 'IN' | 'GB' | 'JP' | 'DE' | 'FR' | 'HK' | 'CN' | 'GLOBAL' | 'EU' | 'BR' | 'AU' | 'CA' | 'KR';

export type Sector =
  | 'Technology'
  | 'Financials'
  | 'Healthcare'
  | 'Consumer Discretionary'
  | 'Consumer Staples'
  | 'Energy'
  | 'Industrials'
  | 'Materials'
  | 'Utilities'
  | 'Real Estate'
  | 'Communication Services'
  | 'Digital Assets'
  | 'Currencies'
  | 'Commodities'
  | 'Fixed Income'
  | 'Broad Market';

/** Static reference data for a tradeable instrument. */
export interface AssetProfile {
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string;
  country: CountryCode;
  currency: string;
  sector: Sector;
  industry: string;
  /** Market capitalisation in the asset's own currency. */
  marketCap: number;
  /** Anchor price used to seed the deterministic price series. */
  basePrice: number;
  /** Annualised volatility used by the simulator (0.10 = 10%). */
  volatility: number;
  /** Long-run annualised drift used by the simulator. */
  drift: number;
  beta: number;
  dividendYield: number;
  peRatio: number | null;
  eps: number | null;
  sharesOutstanding: number;
  employees: number | null;
  ceo: string | null;
  founded: number | null;
  headquarters: string | null;
  website: string | null;
  description: string;
  /** Peer symbols used by the comparison + "similar companies" modules. */
  peers: string[];
  tags: string[];
}

/** A single OHLCV bar. */
export interface Candle {
  /** Epoch milliseconds at the open of the bar. */
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

/** A live-ish price snapshot for an instrument. */
export interface Quote {
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string;
  country: CountryCode;
  currency: string;
  sector: Sector;
  price: number;
  change: number;
  changePercent: number;
  open: number;
  previousClose: number;
  dayHigh: number;
  dayLow: number;
  weekHigh52: number;
  weekLow52: number;
  volume: number;
  avgVolume: number;
  marketCap: number;
  peRatio: number | null;
  eps: number | null;
  dividendYield: number;
  beta: number;
  status: MarketStatus;
  /** Epoch ms of the quote. */
  updatedAt: number;
  /**
   * Whether these figures came from a market data provider or from the
   * deterministic simulator. Surfaced in the UI so a reader is never left
   * guessing which one they are looking at.
   */
  source: 'live' | 'simulated';
  /** Provider that supplied the figures, when `source` is 'live'. */
  provider?: string | null;
}

export type Timeframe = '1D' | '5D' | '1W' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | '5Y' | 'MAX';

export type ChartType = 'candlestick' | 'line' | 'area' | 'bar';

export interface IndicatorPoint {
  t: number;
  value: number | null;
}

export interface MacdPoint {
  t: number;
  macd: number | null;
  signal: number | null;
  histogram: number | null;
}

export interface BollingerPoint {
  t: number;
  upper: number | null;
  middle: number | null;
  lower: number | null;
}

export interface TechnicalSnapshot {
  rsi14: number;
  macd: number;
  macdSignal: number;
  macdHistogram: number;
  sma20: number;
  sma50: number;
  sma200: number;
  ema12: number;
  ema26: number;
  atr14: number;
  bollingerUpper: number;
  bollingerLower: number;
  support: number[];
  resistance: number[];
  /** Aggregate technical stance derived from the individual signals. */
  signal: 'strong-buy' | 'buy' | 'neutral' | 'sell' | 'strong-sell';
  signalScore: number;
}

/* -------------------------------------------------------------------------- */
/*                                Fundamentals                                 */
/* -------------------------------------------------------------------------- */

export interface FinancialPeriod {
  period: string;
  revenue: number;
  grossProfit: number;
  operatingIncome: number;
  netIncome: number;
  ebitda: number;
  eps: number;
}

export interface BalanceSheetPeriod {
  period: string;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  cashAndEquivalents: number;
  shortTermDebt: number;
  longTermDebt: number;
  inventory: number;
  receivables: number;
}

export interface CashFlowPeriod {
  period: string;
  operatingCashFlow: number;
  investingCashFlow: number;
  financingCashFlow: number;
  capex: number;
  freeCashFlow: number;
  dividendsPaid: number;
}

export interface DividendRecord {
  exDate: string;
  payDate: string;
  amount: number;
  yieldPercent: number;
}

export interface EarningsRecord {
  period: string;
  reportDate: string;
  epsEstimate: number;
  epsActual: number | null;
  revenueEstimate: number;
  revenueActual: number | null;
  surprisePercent: number | null;
}

export interface AnalystRating {
  strongBuy: number;
  buy: number;
  hold: number;
  sell: number;
  strongSell: number;
  consensus: 'Strong Buy' | 'Buy' | 'Hold' | 'Sell' | 'Strong Sell';
  targetLow: number;
  targetMean: number;
  targetHigh: number;
  analystCount: number;
}

export interface OwnershipRecord {
  holder: string;
  shares: number;
  percentOutstanding: number;
  changePercent: number;
  reportDate: string;
}

export interface InsiderTransaction {
  name: string;
  role: string;
  type: 'Buy' | 'Sell';
  shares: number;
  price: number;
  value: number;
  date: string;
}

export interface EsgScore {
  total: number;
  environment: number;
  social: number;
  governance: number;
  controversyLevel: number;
  peerRank: number;
  peerCount: number;
}

export interface RiskAnalysis {
  overall: number;
  volatilityRisk: number;
  liquidityRisk: number;
  valuationRisk: number;
  leverageRisk: number;
  concentrationRisk: number;
  maxDrawdown: number;
  sharpeRatio: number;
  sortinoRatio: number;
  var95: number;
  notes: string[];
}

export interface KeyStatistics {
  marketCap: number;
  enterpriseValue: number;
  trailingPE: number | null;
  forwardPE: number | null;
  pegRatio: number | null;
  priceToSales: number | null;
  priceToBook: number | null;
  evToEbitda: number | null;
  profitMargin: number;
  operatingMargin: number;
  returnOnEquity: number;
  returnOnAssets: number;
  revenueGrowth: number;
  earningsGrowth: number;
  debtToEquity: number;
  currentRatio: number;
  quickRatio: number;
  freeCashFlowYield: number;
  payoutRatio: number;
  sharesOutstanding: number;
  floatShares: number;
  shortPercentFloat: number;
  bookValuePerShare: number;
}

export interface AssetFundamentals {
  symbol: string;
  keyStats: KeyStatistics;
  income: FinancialPeriod[];
  balanceSheet: BalanceSheetPeriod[];
  cashFlow: CashFlowPeriod[];
  dividends: DividendRecord[];
  earnings: EarningsRecord[];
  analystRating: AnalystRating;
  institutionalOwnership: OwnershipRecord[];
  insiderTransactions: InsiderTransaction[];
  esg: EsgScore;
  risk: RiskAnalysis;
  management: { name: string; role: string; since: number; bio: string }[];
}

/* -------------------------------------------------------------------------- */
/*                                    News                                     */
/* -------------------------------------------------------------------------- */

export type NewsCategory =
  | 'Global Markets'
  | 'Stocks'
  | 'Cryptocurrency'
  | 'Forex'
  | 'Commodities'
  | 'Economy'
  | 'Technology'
  | 'Banking'
  | 'Startups'
  | 'Corporate Earnings'
  | 'Government Policy'
  | 'India Markets'
  | 'International Markets';

export type Sentiment = 'positive' | 'neutral' | 'negative';

export interface NewsArticle {
  id: string;
  headline: string;
  summary: string;
  body: string;
  source: string;
  author: string;
  category: NewsCategory;
  sentiment: Sentiment;
  sentimentScore: number;
  publishedAt: number;
  relatedSymbols: string[];
  imageSeed: string;
  readMinutes: number;
  trending: boolean;
  url: string;
}

/* -------------------------------------------------------------------------- */
/*                             Economic calendar                               */
/* -------------------------------------------------------------------------- */

export type EventImportance = 'low' | 'medium' | 'high';

export type EconomicEventType =
  | 'Interest Rate'
  | 'Inflation'
  | 'GDP'
  | 'Employment'
  | 'Manufacturing'
  | 'Central Bank Speech'
  | 'Earnings'
  | 'Trade'
  | 'Housing'
  | 'Consumer';

export interface EconomicEvent {
  id: string;
  name: string;
  country: CountryCode;
  type: EconomicEventType;
  /** ISO date (yyyy-MM-dd) */
  date: string;
  /** HH:mm in the venue's local time. */
  time: string;
  timestamp: number;
  importance: EventImportance;
  previous: string | null;
  forecast: string | null;
  actual: string | null;
  unit: string;
  impact: Sentiment | null;
  description: string;
}

/* -------------------------------------------------------------------------- */
/*                             Aggregate market views                          */
/* -------------------------------------------------------------------------- */

export interface SectorPerformance {
  sector: Sector;
  changePercent: number;
  marketCap: number;
  advancers: number;
  decliners: number;
  volume: number;
  leaders: string[];
  laggards: string[];
}

export interface MarketBreadth {
  advancers: number;
  decliners: number;
  unchanged: number;
  newHighs: number;
  newLows: number;
  advanceDeclineRatio: number;
  totalVolume: number;
}

export interface SentimentGauge {
  /** 0-100 Fear & Greed style score. */
  score: number;
  label: 'Extreme Fear' | 'Fear' | 'Neutral' | 'Greed' | 'Extreme Greed';
  previousClose: number;
  weekAgo: number;
  monthAgo: number;
  components: { name: string; score: number; description: string }[];
}

export interface HeatmapNode {
  symbol: string;
  name: string;
  sector: Sector;
  country: CountryCode;
  marketCap: number;
  price: number;
  changePercent: number;
  volume: number;
}

export interface EconomicIndicator {
  name: string;
  country: CountryCode;
  value: number;
  unit: string;
  previous: number;
  change: number;
  updated: string;
  trend: 'up' | 'down' | 'flat';
}

export interface BondYield {
  symbol: string;
  name: string;
  country: CountryCode;
  maturity: string;
  yield: number;
  change: number;
  previous: number;
}

export interface MarketOverview {
  indices: Quote[];
  gainers: Quote[];
  losers: Quote[];
  mostActive: Quote[];
  crypto: Quote[];
  forex: Quote[];
  commodities: Quote[];
  bonds: BondYield[];
  sectors: SectorPerformance[];
  breadth: MarketBreadth;
  sentiment: SentimentGauge;
  indicators: EconomicIndicator[];
  updatedAt: number;
}

/* -------------------------------------------------------------------------- */
/*                                  Screener                                   */
/* -------------------------------------------------------------------------- */

export interface ScreenerFilters {
  query?: string;
  countries?: CountryCode[];
  exchanges?: string[];
  sectors?: Sector[];
  industries?: string[];
  types?: AssetType[];
  priceMin?: number;
  priceMax?: number;
  marketCapMin?: number;
  marketCapMax?: number;
  volumeMin?: number;
  peMin?: number;
  peMax?: number;
  dividendYieldMin?: number;
  dividendYieldMax?: number;
  revenueGrowthMin?: number;
  profitGrowthMin?: number;
  debtToEquityMax?: number;
  roeMin?: number;
  rsiMin?: number;
  rsiMax?: number;
  maTrend?: 'above-sma50' | 'below-sma50' | 'above-sma200' | 'below-sma200' | 'golden-cross' | 'death-cross';
  perf52wMin?: number;
  perf52wMax?: number;
  analystRating?: AnalystRating['consensus'][];
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  limit?: number;
}

export interface ScreenerRow {
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string;
  country: CountryCode;
  sector: Sector;
  industry: string;
  price: number;
  changePercent: number;
  volume: number;
  marketCap: number;
  peRatio: number | null;
  dividendYield: number;
  revenueGrowth: number;
  profitGrowth: number;
  debtToEquity: number;
  roe: number;
  rsi14: number;
  sma50: number;
  sma200: number;
  perf52w: number;
  analystConsensus: AnalystRating['consensus'];
  currency: string;
}
