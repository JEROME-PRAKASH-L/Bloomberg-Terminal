/**
 * Application-domain types: users, portfolios, watchlists, alerts, reports,
 * paper trading and the AI assistant. These map 1:1 onto the Supabase schema
 * in `supabase/schema.sql`.
 */

import type { AssetType, CountryCode, NewsCategory, Sentiment, Timeframe } from './market';

export type UserRole = 'investor' | 'analyst' | 'portfolio_manager' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  phone: string | null;
  country: CountryCode;
  preferredCurrency: string;
  preferredMarket: 'US' | 'IN' | 'GLOBAL';
  language: string;
  theme: 'dark' | 'light' | 'system';
  isDemo: boolean;
  status: 'active' | 'suspended' | 'pending';
  createdAt: string;
  lastSeenAt: string;
  notificationPreferences: NotificationPreferences;
  dashboardPreferences: DashboardPreferences;
}

export interface NotificationPreferences {
  priceAlerts: boolean;
  newsAlerts: boolean;
  earningsAlerts: boolean;
  portfolioAlerts: boolean;
  economicEvents: boolean;
  email: boolean;
  push: boolean;
  digestFrequency: 'realtime' | 'hourly' | 'daily' | 'off';
}

export interface DashboardPreferences {
  refreshIntervalMs: number;
  compactMode: boolean;
  showTicker: boolean;
  showNewsPanel: boolean;
  defaultTimeframe: Timeframe;
  numberFormat: 'international' | 'indian';
}

/** Role → capability map consumed by `hasPermission()`. */
export type Permission =
  | 'portfolio:write'
  | 'portfolio:read'
  | 'watchlist:write'
  | 'reports:generate'
  | 'reports:advanced'
  | 'screener:advanced'
  | 'trading:paper'
  | 'admin:panel'
  | 'admin:users'
  | 'admin:content'
  | 'ai:assistant'
  | 'alerts:write';

/* -------------------------------------------------------------------------- */
/*                                  Watchlist                                  */
/* -------------------------------------------------------------------------- */

export interface WatchlistItem {
  id: string;
  watchlistId: string;
  symbol: string;
  position: number;
  note: string | null;
  targetPrice: number | null;
  addedAt: string;
  addedPrice: number | null;
}

export interface Watchlist {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  color: string;
  isDefault: boolean;
  createdAt: string;
  items: WatchlistItem[];
}

/* -------------------------------------------------------------------------- */
/*                                  Portfolio                                  */
/* -------------------------------------------------------------------------- */

export type TransactionType = 'buy' | 'sell' | 'dividend' | 'split' | 'deposit' | 'withdrawal';

export interface Transaction {
  id: string;
  portfolioId: string;
  symbol: string;
  type: TransactionType;
  quantity: number;
  price: number;
  fees: number;
  /** ISO date */
  date: string;
  notes: string | null;
  createdAt: string;
}

export interface Holding {
  id: string;
  portfolioId: string;
  symbol: string;
  quantity: number;
  avgCost: number;
  fees: number;
  firstPurchaseDate: string;
  notes: string | null;
}

export interface Portfolio {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  baseCurrency: string;
  cash: number;
  benchmarkSymbol: string;
  createdAt: string;
  holdings: Holding[];
  transactions: Transaction[];
}

/** Derived, fully-computed view of a holding. Never persisted. */
export interface HoldingValuation {
  symbol: string;
  name: string;
  type: AssetType;
  sector: string;
  country: CountryCode;
  currency: string;
  quantity: number;
  avgCost: number;
  costBasis: number;
  price: number;
  marketValue: number;
  dayChange: number;
  dayChangePercent: number;
  unrealizedPL: number;
  unrealizedPLPercent: number;
  realizedPL: number;
  dividendIncome: number;
  weight: number;
  fees: number;
}

export interface AllocationSlice {
  label: string;
  value: number;
  percent: number;
  changePercent: number;
}

export interface PortfolioSummary {
  portfolioId: string;
  name: string;
  baseCurrency: string;
  cash: number;
  totalInvested: number;
  marketValue: number;
  totalValue: number;
  dayChange: number;
  dayChangePercent: number;
  totalPL: number;
  totalPLPercent: number;
  realizedPL: number;
  unrealizedPL: number;
  dividendIncome: number;
  totalFees: number;
  riskScore: number;
  volatility: number;
  sharpe: number;
  beta: number;
  maxDrawdown: number;
  diversification: number;
  bestPerformer: HoldingValuation | null;
  worstPerformer: HoldingValuation | null;
  holdings: HoldingValuation[];
  byAsset: AllocationSlice[];
  bySector: AllocationSlice[];
  byCountry: AllocationSlice[];
  byType: AllocationSlice[];
}

export interface PerformancePoint {
  t: number;
  portfolio: number;
  benchmark: number;
  invested: number;
}

/* -------------------------------------------------------------------------- */
/*                              Alerts + notifications                         */
/* -------------------------------------------------------------------------- */

export type AlertType =
  | 'price_above'
  | 'price_below'
  | 'percent_move'
  | 'volume_above'
  | 'news'
  | 'earnings'
  | 'technical'
  | 'portfolio_pl'
  | 'economic_event';

export type AlertStatus = 'active' | 'triggered' | 'paused' | 'expired';

export interface Alert {
  id: string;
  userId: string;
  symbol: string | null;
  type: AlertType;
  /** Numeric threshold; meaning depends on `type`. */
  threshold: number;
  /** For technical alerts: 'rsi_overbought' | 'macd_cross' | 'sma50_cross' ... */
  condition: string | null;
  note: string | null;
  status: AlertStatus;
  repeat: boolean;
  createdAt: string;
  triggeredAt: string | null;
  lastValue: number | null;
}

export type NotificationKind = 'alert' | 'news' | 'system' | 'portfolio' | 'earnings' | 'report';

export interface AppNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  symbol: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
}

/* -------------------------------------------------------------------------- */
/*                                   Reports                                   */
/* -------------------------------------------------------------------------- */

export type ReportType =
  | 'daily_market'
  | 'weekly_market'
  | 'company_analysis'
  | 'portfolio_performance'
  | 'technical_analysis'
  | 'economic_outlook'
  | 'sector_analysis'
  | 'asset_comparison'
  | 'watchlist';

export interface ReportSectionToggle {
  coverPage: boolean;
  executiveSummary: boolean;
  marketOverview: boolean;
  assetAnalysis: boolean;
  charts: boolean;
  financialStatistics: boolean;
  technicalAnalysis: boolean;
  newsSummary: boolean;
  riskAnalysis: boolean;
  findings: boolean;
  conclusion: boolean;
  disclaimer: boolean;
}

export interface ReportConfig {
  title: string;
  type: ReportType;
  symbols: string[];
  portfolioId?: string;
  watchlistId?: string;
  sector?: string;
  from: string;
  to: string;
  timeframe: Timeframe;
  chartTypes: ('line' | 'candlestick' | 'area' | 'bar')[];
  indicators: string[];
  sections: ReportSectionToggle;
  author: string;
  notes?: string;
}

export interface SavedReport {
  id: string;
  userId: string;
  title: string;
  type: ReportType;
  config: ReportConfig;
  summary: string;
  createdAt: string;
  pageCount: number;
  sizeKb: number;
}

/* -------------------------------------------------------------------------- */
/*                              Paper trading                                  */
/* -------------------------------------------------------------------------- */

export type OrderSide = 'buy' | 'sell';
export type OrderKind = 'market' | 'limit' | 'stop';
export type OrderStatus = 'open' | 'filled' | 'cancelled' | 'rejected' | 'expired';

export interface PaperOrder {
  id: string;
  userId: string;
  accountId: string;
  symbol: string;
  side: OrderSide;
  kind: OrderKind;
  quantity: number;
  limitPrice: number | null;
  stopPrice: number | null;
  filledPrice: number | null;
  filledQuantity: number;
  status: OrderStatus;
  fees: number;
  createdAt: string;
  updatedAt: string;
  rejectReason: string | null;
}

export interface PaperPosition {
  symbol: string;
  quantity: number;
  avgPrice: number;
  openedAt: string;
}

export interface ClosedTrade {
  id: string;
  symbol: string;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  realizedPL: number;
  realizedPLPercent: number;
  openedAt: string;
  closedAt: string;
  fees: number;
}

export interface PaperAccount {
  id: string;
  userId: string;
  startingBalance: number;
  cash: number;
  positions: PaperPosition[];
  orders: PaperOrder[];
  closedTrades: ClosedTrade[];
  createdAt: string;
}

/* -------------------------------------------------------------------------- */
/*                                AI assistant                                 */
/* -------------------------------------------------------------------------- */

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  /** Structured payload the UI renders as tables/charts alongside prose. */
  attachments?: ChatAttachment[];
  intent?: string;
  saved?: boolean;
}

export type ChatAttachment =
  | { kind: 'quote-table'; title: string; symbols: string[] }
  | { kind: 'metric-grid'; title: string; metrics: { label: string; value: string; tone?: 'up' | 'down' | 'neutral' }[] }
  | { kind: 'bar-chart'; title: string; data: { label: string; value: number }[]; unit?: string }
  | { kind: 'news-list'; title: string; ids: string[] }
  | { kind: 'links'; title: string; links: { label: string; href: string }[] };

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                             Dashboard layouts                               */
/* -------------------------------------------------------------------------- */

export type WidgetId =
  | 'market-summary'
  | 'indices'
  | 'gainers'
  | 'losers'
  | 'most-active'
  | 'crypto'
  | 'forex'
  | 'commodities'
  | 'bonds'
  | 'indicators'
  | 'sentiment'
  | 'sectors'
  | 'heatmap'
  | 'news'
  | 'watchlist'
  | 'portfolio'
  | 'earnings'
  | 'calendar'
  | 'alerts'
  | 'performance-chart';

export interface WidgetInstance {
  /** Instance id — a widget type may appear more than once. */
  id: string;
  widget: WidgetId;
  /** Column span on a 12-column grid. */
  w: number;
  /** Row span; one row unit = 44px. */
  h: number;
  order: number;
  settings?: Record<string, unknown>;
}

export interface DashboardLayout {
  id: string;
  userId: string;
  name: string;
  widgets: WidgetInstance[];
  isDefault: boolean;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                                   Misc                                      */
/* -------------------------------------------------------------------------- */

export interface SavedScreen {
  id: string;
  userId: string;
  name: string;
  filters: Record<string, unknown>;
  createdAt: string;
}

export interface SavedArticle {
  id: string;
  userId: string;
  articleId: string;
  savedAt: string;
}

export interface FeedbackEntry {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  category: 'support' | 'sales' | 'bug' | 'feature' | 'other';
  status: 'new' | 'in_progress' | 'resolved';
  createdAt: string;
}

export interface NewsFilters {
  query?: string;
  categories?: NewsCategory[];
  sentiments?: Sentiment[];
  symbols?: string[];
  sort?: 'latest' | 'relevance' | 'trending';
  limit?: number;
  offset?: number;
}
