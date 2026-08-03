/**
 * Demo seed data.
 *
 * Every account created in Demo Mode starts from this state: three watchlists,
 * a funded multi-asset portfolio with a real transaction ledger, live alerts, a
 * populated notification centre and a paper-trading account. The ledger is
 * intentionally messy — partial sells, dividends, brokerage fees — so the
 * portfolio analytics have something meaningful to compute.
 */

import type {
  Alert,
  AppNotification,
  DashboardLayout,
  PaperAccount,
  Portfolio,
  SavedScreen,
  Transaction,
  UserProfile,
  Watchlist,
  WidgetInstance,
} from '@/types/app';
import { getQuote } from '@/lib/market/quotes';
import { priceInBase } from '@/lib/market/fx';
import { lastTradingDay } from '@/lib/market/series';
import { getAsset } from '@/lib/market/universe';
import { rngFor } from '@/lib/market/random';

const MS_DAY = 86_400_000;

function isoDaysAgo(days: number): string {
  return new Date((lastTradingDay() - days) * MS_DAY).toISOString().slice(0, 10);
}

function isoTimeAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

let counter = 0;
export function uid(prefix = 'id'): string {
  counter += 1;
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${rand}`;
}

/* -------------------------------------------------------------------------- */
/*                                Demo profile                                 */
/* -------------------------------------------------------------------------- */

export const DEMO_USER_ID = 'demo-user-0001';

export function demoProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: DEMO_USER_ID,
    email: 'demo@finspherepro.io',
    fullName: 'Alex Morgan',
    role: 'portfolio_manager',
    avatarUrl: null,
    phone: '+1 415 555 0142',
    country: 'US',
    preferredCurrency: 'USD',
    preferredMarket: 'GLOBAL',
    language: 'en-GB',
    theme: 'dark',
    isDemo: true,
    status: 'active',
    createdAt: new Date((lastTradingDay() - 214) * MS_DAY).toISOString(),
    lastSeenAt: new Date().toISOString(),
    notificationPreferences: {
      priceAlerts: true,
      newsAlerts: true,
      earningsAlerts: true,
      portfolioAlerts: true,
      economicEvents: true,
      email: false,
      push: true,
      digestFrequency: 'realtime',
    },
    dashboardPreferences: {
      refreshIntervalMs: 2500,
      compactMode: false,
      showTicker: true,
      showNewsPanel: true,
      defaultTimeframe: '3M',
      numberFormat: 'international',
    },
    ...overrides,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Watchlists                                  */
/* -------------------------------------------------------------------------- */

interface WatchSeed {
  name: string;
  description: string;
  color: string;
  symbols: string[];
  isDefault?: boolean;
}

const WATCHLIST_SEEDS: WatchSeed[] = [
  {
    name: 'Core Holdings',
    description: 'Positions held in the primary book',
    color: '#f5a623',
    symbols: ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'JPM', 'UNH', 'LLY'],
    isDefault: true,
  },
  {
    name: 'India Focus',
    description: 'NSE large-caps under active review',
    color: '#22c55e',
    symbols: ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'BHARTIARTL', 'LT', 'SUNPHARMA'],
  },
  {
    name: 'Macro & Digital',
    description: 'Cross-asset risk monitors',
    color: '#38bdf8',
    symbols: ['BTC', 'ETH', 'XAUUSD', 'WTI', 'US10Y', 'DXY', 'VIX', 'EURUSD'],
  },
];

export function demoWatchlists(userId = DEMO_USER_ID): Watchlist[] {
  return WATCHLIST_SEEDS.map((seed, wi) => {
    const id = `wl_demo_${wi}`;
    const rng = rngFor('watchlist', seed.name);
    return {
      id,
      userId,
      name: seed.name,
      description: seed.description,
      color: seed.color,
      isDefault: Boolean(seed.isDefault),
      createdAt: new Date((lastTradingDay() - 180 + wi * 12) * MS_DAY).toISOString(),
      items: seed.symbols.map((symbol, i) => {
        const quote = getQuote(symbol);
        const addedPrice = Number((quote.price * rng.range(0.82, 1.08)).toFixed(4));
        return {
          id: `wli_demo_${wi}_${i}`,
          watchlistId: id,
          symbol,
          position: i,
          note:
            i === 0
              ? 'Core position — reviewing on next earnings print.'
              : i === 2
                ? 'Watching for a break above the 50-day.'
                : null,
          targetPrice: rng.chance(0.45) ? Number((quote.price * rng.range(1.05, 1.28)).toFixed(2)) : null,
          addedAt: new Date((lastTradingDay() - rng.int(10, 160)) * MS_DAY).toISOString(),
          addedPrice,
        };
      }),
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                                 Portfolio                                   */
/* -------------------------------------------------------------------------- */

interface PositionSeed {
  symbol: string;
  quantity: number;
  daysAgo: number;
  /** Discount/premium versus the price on the purchase date. */
  entryFactor: number;
}

const POSITION_SEEDS: PositionSeed[] = [
  { symbol: 'AAPL', quantity: 220, daysAgo: 420, entryFactor: 0.72 },
  { symbol: 'MSFT', quantity: 140, daysAgo: 380, entryFactor: 0.78 },
  { symbol: 'NVDA', quantity: 380, daysAgo: 300, entryFactor: 0.44 },
  { symbol: 'GOOGL', quantity: 260, daysAgo: 340, entryFactor: 0.83 },
  { symbol: 'AMZN', quantity: 180, daysAgo: 250, entryFactor: 0.88 },
  { symbol: 'JPM', quantity: 150, daysAgo: 500, entryFactor: 0.74 },
  { symbol: 'LLY', quantity: 45, daysAgo: 290, entryFactor: 0.68 },
  { symbol: 'COST', quantity: 40, daysAgo: 210, entryFactor: 0.86 },
  { symbol: 'XOM', quantity: 260, daysAgo: 460, entryFactor: 0.91 },
  { symbol: 'RELIANCE', quantity: 320, daysAgo: 400, entryFactor: 0.84 },
  { symbol: 'TCS', quantity: 180, daysAgo: 360, entryFactor: 0.88 },
  { symbol: 'HDFCBANK', quantity: 450, daysAgo: 320, entryFactor: 0.95 },
  { symbol: 'INFY', quantity: 300, daysAgo: 280, entryFactor: 0.9 },
  { symbol: 'SPY', quantity: 120, daysAgo: 540, entryFactor: 0.79 },
  { symbol: 'QQQ', quantity: 90, daysAgo: 430, entryFactor: 0.73 },
  { symbol: 'GLD', quantity: 200, daysAgo: 380, entryFactor: 0.87 },
  { symbol: 'BTC', quantity: 1.85, daysAgo: 330, entryFactor: 0.62 },
  { symbol: 'ETH', quantity: 14, daysAgo: 310, entryFactor: 0.71 },
];

const DEMO_PORTFOLIO_ID = 'pf_demo_0001';

export function demoPortfolio(userId = DEMO_USER_ID): Portfolio {
  const transactions: Transaction[] = [];
  const rng = rngFor('portfolio', 'demo');

  // Opening deposit.
  transactions.push({
    id: 'tx_demo_deposit',
    portfolioId: DEMO_PORTFOLIO_ID,
    symbol: 'CASH',
    type: 'deposit',
    quantity: 1,
    price: 750_000,
    fees: 0,
    date: isoDaysAgo(560),
    notes: 'Initial funding',
    createdAt: new Date((lastTradingDay() - 560) * MS_DAY).toISOString(),
  });

  POSITION_SEEDS.forEach((seed, i) => {
    const asset = getAsset(seed.symbol);
    if (!asset) return;
    const quote = getQuote(seed.symbol);
    const entryPrice = Number((quote.price * seed.entryFactor).toFixed(4));
    const feeRate = asset.country === 'IN' ? 0.0009 : 0.0005;

    // Primary purchase.
    transactions.push({
      id: `tx_demo_buy_${i}`,
      portfolioId: DEMO_PORTFOLIO_ID,
      symbol: seed.symbol,
      type: 'buy',
      quantity: seed.quantity,
      price: entryPrice,
      fees: Number((entryPrice * seed.quantity * feeRate).toFixed(2)),
      date: isoDaysAgo(seed.daysAgo),
      notes: i % 4 === 0 ? 'Initial allocation' : null,
      createdAt: new Date((lastTradingDay() - seed.daysAgo) * MS_DAY).toISOString(),
    });

    // A follow-on add for roughly a third of positions.
    if (rng.chance(0.35)) {
      const addDays = Math.max(20, Math.round(seed.daysAgo * rng.range(0.3, 0.7)));
      const addPrice = Number((quote.price * rng.range(0.8, 1.05)).toFixed(4));
      const addQty = Math.max(1, Math.round(seed.quantity * rng.range(0.2, 0.45) * 100) / 100);
      transactions.push({
        id: `tx_demo_add_${i}`,
        portfolioId: DEMO_PORTFOLIO_ID,
        symbol: seed.symbol,
        type: 'buy',
        quantity: addQty,
        price: addPrice,
        fees: Number((addPrice * addQty * feeRate).toFixed(2)),
        date: isoDaysAgo(addDays),
        notes: 'Added on weakness',
        createdAt: new Date((lastTradingDay() - addDays) * MS_DAY).toISOString(),
      });
    }

    // A partial trim for a couple of names, to produce realized P&L.
    if (rng.chance(0.22)) {
      const sellDays = Math.max(10, Math.round(seed.daysAgo * rng.range(0.15, 0.5)));
      const sellPrice = Number((quote.price * rng.range(0.95, 1.18)).toFixed(4));
      const sellQty = Math.max(1, Math.round(seed.quantity * rng.range(0.15, 0.3) * 100) / 100);
      transactions.push({
        id: `tx_demo_sell_${i}`,
        portfolioId: DEMO_PORTFOLIO_ID,
        symbol: seed.symbol,
        type: 'sell',
        quantity: sellQty,
        price: sellPrice,
        fees: Number((sellPrice * sellQty * feeRate).toFixed(2)),
        date: isoDaysAgo(sellDays),
        notes: 'Partial profit-taking',
        createdAt: new Date((lastTradingDay() - sellDays) * MS_DAY).toISOString(),
      });
    }

    // Dividend receipts for income-paying names.
    if (asset.dividendYield > 0.3) {
      const payments = Math.min(4, Math.floor(seed.daysAgo / 95));
      for (let p = 0; p < payments; p++) {
        const days = Math.max(5, seed.daysAgo - p * 92 - 20);
        const amount = (asset.basePrice * asset.dividendYield) / 100 / (asset.country === 'IN' ? 1 : 4);
        transactions.push({
          id: `tx_demo_div_${i}_${p}`,
          portfolioId: DEMO_PORTFOLIO_ID,
          symbol: seed.symbol,
          type: 'dividend',
          quantity: seed.quantity,
          price: Number(amount.toFixed(4)),
          fees: 0,
          date: isoDaysAgo(days),
          notes: null,
          createdAt: new Date((lastTradingDay() - days) * MS_DAY).toISOString(),
        });
      }
    }
  });

  transactions.sort((a, b) => b.date.localeCompare(a.date));

  // Cash is derived from the ledger so the numbers reconcile exactly.
  const cash = transactions.reduce((acc, tx) => {
    switch (tx.type) {
      case 'deposit':
        return acc + tx.price * (tx.quantity || 1);
      case 'withdrawal':
        return acc - tx.price * (tx.quantity || 1);
      case 'buy':
        return acc - tx.price * tx.quantity - tx.fees;
      case 'sell':
        return acc + tx.price * tx.quantity - tx.fees;
      case 'dividend':
        return acc + tx.price * (tx.quantity || 1);
      default:
        return acc;
    }
  }, 0);

  return {
    id: DEMO_PORTFOLIO_ID,
    userId,
    name: 'Global Growth Book',
    description: 'Multi-asset discretionary portfolio spanning US and Indian equities, ETFs and digital assets.',
    baseCurrency: 'USD',
    cash: Number(Math.max(0, cash).toFixed(2)),
    benchmarkSymbol: 'SPX',
    createdAt: new Date((lastTradingDay() - 560) * MS_DAY).toISOString(),
    holdings: [],
    transactions,
  };
}

/* -------------------------------------------------------------------------- */
/*                                   Alerts                                    */
/* -------------------------------------------------------------------------- */

export function demoAlerts(userId = DEMO_USER_ID): Alert[] {
  const specs: { symbol: string; type: Alert['type']; factor: number; note: string; condition?: string }[] = [
    { symbol: 'AAPL', type: 'price_above', factor: 1.06, note: 'Take-profit level on core position' },
    { symbol: 'NVDA', type: 'price_below', factor: 0.92, note: 'Risk trigger — reassess position sizing' },
    { symbol: 'RELIANCE', type: 'price_above', factor: 1.04, note: 'Breakout confirmation level' },
    { symbol: 'BTC', type: 'percent_move', factor: 5, note: 'Volatility monitor' },
    { symbol: 'TCS', type: 'earnings', factor: 0, note: 'Quarterly results' },
    { symbol: 'SPX', type: 'technical', factor: 70, note: 'Index overbought watch', condition: 'rsi_overbought' },
    { symbol: 'XAUUSD', type: 'price_above', factor: 1.03, note: 'Gold breakout level' },
    { symbol: 'INFY', type: 'volume_above', factor: 1.8, note: 'Unusual volume monitor' },
  ];

  return specs.map((spec, i) => {
    const quote = getQuote(spec.symbol);
    const rng = rngFor('alert', spec.symbol, i);
    let threshold: number;
    switch (spec.type) {
      case 'percent_move':
        threshold = spec.factor;
        break;
      case 'technical':
        threshold = spec.factor;
        break;
      case 'volume_above':
        threshold = Math.round(quote.avgVolume * spec.factor);
        break;
      case 'earnings':
        threshold = 0;
        break;
      default:
        threshold = Number((quote.price * spec.factor).toFixed(2));
    }
    const triggered = i === 1 || i === 6;
    return {
      id: `al_demo_${i}`,
      userId,
      symbol: spec.symbol,
      type: spec.type,
      threshold,
      condition: spec.condition ?? null,
      note: spec.note,
      status: triggered ? 'triggered' : 'active',
      repeat: rng.chance(0.3),
      createdAt: new Date((lastTradingDay() - rng.int(3, 60)) * MS_DAY).toISOString(),
      triggeredAt: triggered ? isoTimeAgo(rng.int(2, 30)) : null,
      lastValue: quote.price,
    } satisfies Alert;
  });
}

/* -------------------------------------------------------------------------- */
/*                               Notifications                                 */
/* -------------------------------------------------------------------------- */

export function demoNotifications(userId = DEMO_USER_ID): AppNotification[] {
  const nvda = getQuote('NVDA');
  const gold = getQuote('XAUUSD');
  const nifty = getQuote('NIFTY');

  const items: Omit<AppNotification, 'id' | 'userId'>[] = [
    {
      kind: 'alert',
      title: 'NVDA price alert triggered',
      body: `NVIDIA traded through your ${nvda.currency === 'USD' ? '$' : ''}${(nvda.price * 0.92).toFixed(2)} risk level. Current price ${nvda.price.toFixed(2)}.`,
      symbol: 'NVDA',
      href: '/markets/NVDA',
      read: false,
      createdAt: isoTimeAgo(1.4),
      severity: 'warning',
    },
    {
      kind: 'alert',
      title: 'Gold breakout level reached',
      body: `Spot gold printed ${gold.price.toFixed(2)}, clearing the level you set. Momentum indicators remain constructive.`,
      symbol: 'XAUUSD',
      href: '/markets/XAUUSD',
      read: false,
      createdAt: isoTimeAgo(3.2),
      severity: 'success',
    },
    {
      kind: 'portfolio',
      title: 'Daily portfolio summary available',
      body: 'Your Global Growth Book has been revalued at the session close. Attribution and risk metrics are refreshed.',
      symbol: null,
      href: '/portfolio',
      read: false,
      createdAt: isoTimeAgo(6),
      severity: 'info',
    },
    {
      kind: 'earnings',
      title: 'Upcoming earnings in your watchlist',
      body: 'Three instruments on your Core Holdings list report within the next ten sessions.',
      symbol: null,
      href: '/calendar',
      read: true,
      createdAt: isoTimeAgo(21),
      severity: 'info',
    },
    {
      kind: 'news',
      title: 'India markets update',
      body: `NIFTY 50 closed at ${nifty.price.toFixed(2)} (${nifty.changePercent >= 0 ? '+' : ''}${nifty.changePercent.toFixed(2)}%). Banking led the move.`,
      symbol: 'NIFTY',
      href: '/news',
      read: true,
      createdAt: isoTimeAgo(26),
      severity: 'info',
    },
    {
      kind: 'report',
      title: 'Weekly market report generated',
      body: 'Your scheduled weekly market report is ready to download as PDF.',
      symbol: null,
      href: '/reports',
      read: true,
      createdAt: isoTimeAgo(48),
      severity: 'success',
    },
    {
      kind: 'system',
      title: 'Welcome to FinSphere Pro',
      body: 'Press Ctrl+K at any time to open the command bar. All market data on this platform is simulated.',
      symbol: null,
      href: '/dashboard',
      read: true,
      createdAt: isoTimeAgo(72),
      severity: 'info',
    },
  ];

  return items.map((n, i) => ({ ...n, id: `nt_demo_${i}`, userId }));
}

/* -------------------------------------------------------------------------- */
/*                              Paper trading                                  */
/* -------------------------------------------------------------------------- */

export const PAPER_STARTING_BALANCE = 100_000;

/** The simulator holds a single USD cash balance — see PAPER_BASE_CURRENCY. */
const PAPER_BASE = 'USD';

/** Entry price for a demo position, expressed in the account's base currency. */
function demoEntryPrice(symbol: string, factor: number): number {
  return Number(priceInBase(symbol, getQuote(symbol).price, PAPER_BASE).toFixed(2));
}

export function demoPaperAccount(userId = DEMO_USER_ID): PaperAccount {
  const rng = rngFor('paper', 'demo');

  // Position sizes are expressed as a target share of the starting balance so
  // the book stays affordable regardless of where the simulated tape opens.
  const positions = [
    { symbol: 'AAPL', weight: 0.11, factor: 0.97, daysAgo: 26 },
    { symbol: 'TSLA', weight: 0.08, factor: 1.04, daysAgo: 14 },
    { symbol: 'BTC', weight: 0.09, factor: 0.93, daysAgo: 40 },
    { symbol: 'INFY', weight: 0.06, factor: 0.99, daysAgo: 9 },
  ].map((p) => {
    const avgPrice = demoEntryPrice(p.symbol, p.factor);
    const target = PAPER_STARTING_BALANCE * p.weight;
    // Fractional units for high-priced assets, whole units otherwise.
    const raw = target / Math.max(avgPrice, 0.01);
    const quantity = raw < 10 ? Number(raw.toFixed(4)) : Math.max(1, Math.round(raw));
    return {
      symbol: p.symbol,
      quantity,
      avgPrice,
      openedAt: new Date((lastTradingDay() - p.daysAgo) * MS_DAY).toISOString(),
    };
  });

  const invested = positions.reduce((s, p) => s + p.quantity * p.avgPrice, 0);

  const closedTrades = [
    { symbol: 'MSFT', quantity: 12, entryFactor: 0.94, exitFactor: 1.02, opened: 62, closed: 31 },
    { symbol: 'NVDA', quantity: 25, entryFactor: 1.05, exitFactor: 0.96, opened: 48, closed: 22 },
    { symbol: 'ETH', quantity: 3, entryFactor: 0.88, exitFactor: 1.06, opened: 70, closed: 40 },
    { symbol: 'RELIANCE', quantity: 80, entryFactor: 0.98, exitFactor: 1.03, opened: 35, closed: 12 },
  ].map((t, i) => {
    const price = priceInBase(t.symbol, getQuote(t.symbol).price, PAPER_BASE);
    const entryPrice = Number((price * t.entryFactor).toFixed(2));
    const exitPrice = Number((price * t.exitFactor).toFixed(2));
    const fees = Number((entryPrice * t.quantity * 0.0005 + exitPrice * t.quantity * 0.0005).toFixed(2));
    const realizedPL = Number(((exitPrice - entryPrice) * t.quantity - fees).toFixed(2));
    return {
      id: `ct_demo_${i}`,
      symbol: t.symbol,
      quantity: t.quantity,
      entryPrice,
      exitPrice,
      realizedPL,
      realizedPLPercent: Number(((realizedPL / (entryPrice * t.quantity)) * 100).toFixed(2)),
      openedAt: new Date((lastTradingDay() - t.opened) * MS_DAY).toISOString(),
      closedAt: new Date((lastTradingDay() - t.closed) * MS_DAY).toISOString(),
      fees,
    };
  });

  const realized = closedTrades.reduce((s, t) => s + t.realizedPL, 0);

  const orders = [
    ...positions.map((p, i) => ({
      id: `po_demo_open_${i}`,
      userId,
      accountId: 'pa_demo_0001',
      symbol: p.symbol,
      side: 'buy' as const,
      kind: 'market' as const,
      quantity: p.quantity,
      limitPrice: null,
      stopPrice: null,
      filledPrice: p.avgPrice,
      filledQuantity: p.quantity,
      status: 'filled' as const,
      fees: Number((p.avgPrice * p.quantity * 0.0005).toFixed(2)),
      createdAt: p.openedAt,
      updatedAt: p.openedAt,
      rejectReason: null,
    })),
    {
      id: 'po_demo_pending_0',
      userId,
      accountId: 'pa_demo_0001',
      symbol: 'GOOGL',
      side: 'buy' as const,
      kind: 'limit' as const,
      quantity: 50,
      limitPrice: Number((priceInBase('GOOGL', getQuote('GOOGL').price, PAPER_BASE) * 0.96).toFixed(2)),
      stopPrice: null,
      filledPrice: null,
      filledQuantity: 0,
      status: 'open' as const,
      fees: 0,
      createdAt: isoTimeAgo(rng.int(4, 20)),
      updatedAt: isoTimeAgo(rng.int(4, 20)),
      rejectReason: null,
    },
    {
      id: 'po_demo_pending_1',
      userId,
      accountId: 'pa_demo_0001',
      symbol: 'AAPL',
      side: 'sell' as const,
      kind: 'limit' as const,
      quantity: 20,
      limitPrice: Number((priceInBase('AAPL', getQuote('AAPL').price, PAPER_BASE) * 1.05).toFixed(2)),
      stopPrice: null,
      filledPrice: null,
      filledQuantity: 0,
      status: 'open' as const,
      fees: 0,
      createdAt: isoTimeAgo(rng.int(2, 12)),
      updatedAt: isoTimeAgo(rng.int(2, 12)),
      rejectReason: null,
    },
  ];

  return {
    id: 'pa_demo_0001',
    userId,
    startingBalance: PAPER_STARTING_BALANCE,
    cash: Number(Math.max(0, PAPER_STARTING_BALANCE - invested + realized).toFixed(2)),
    positions,
    orders,
    closedTrades,
    createdAt: new Date((lastTradingDay() - 90) * MS_DAY).toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/*                             Dashboard layout                                */
/* -------------------------------------------------------------------------- */

export const DEFAULT_WIDGETS: WidgetInstance[] = [
  { id: 'w-market-summary', widget: 'market-summary', w: 12, h: 3, order: 0 },
  { id: 'w-indices', widget: 'indices', w: 8, h: 7, order: 1 },
  { id: 'w-sentiment', widget: 'sentiment', w: 4, h: 7, order: 2 },
  { id: 'w-performance-chart', widget: 'performance-chart', w: 8, h: 8, order: 3 },
  { id: 'w-watchlist', widget: 'watchlist', w: 4, h: 8, order: 4 },
  { id: 'w-gainers', widget: 'gainers', w: 4, h: 7, order: 5 },
  { id: 'w-losers', widget: 'losers', w: 4, h: 7, order: 6 },
  { id: 'w-most-active', widget: 'most-active', w: 4, h: 7, order: 7 },
  { id: 'w-sectors', widget: 'sectors', w: 6, h: 7, order: 8 },
  { id: 'w-heatmap', widget: 'heatmap', w: 6, h: 7, order: 9 },
  { id: 'w-portfolio', widget: 'portfolio', w: 5, h: 7, order: 10 },
  { id: 'w-crypto', widget: 'crypto', w: 4, h: 7, order: 11 },
  { id: 'w-commodities', widget: 'commodities', w: 3, h: 7, order: 12 },
  { id: 'w-forex', widget: 'forex', w: 4, h: 6, order: 13 },
  { id: 'w-bonds', widget: 'bonds', w: 4, h: 6, order: 14 },
  { id: 'w-indicators', widget: 'indicators', w: 4, h: 6, order: 15 },
  { id: 'w-news', widget: 'news', w: 6, h: 8, order: 16 },
  { id: 'w-calendar', widget: 'calendar', w: 6, h: 8, order: 17 },
  { id: 'w-earnings', widget: 'earnings', w: 6, h: 6, order: 18 },
  { id: 'w-alerts', widget: 'alerts', w: 6, h: 6, order: 19 },
];

export function demoDashboardLayout(userId = DEMO_USER_ID): DashboardLayout {
  return {
    id: 'dl_demo_default',
    userId,
    name: 'Default Workspace',
    widgets: DEFAULT_WIDGETS,
    isDefault: true,
    updatedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/*                               Saved screens                                 */
/* -------------------------------------------------------------------------- */

export function demoSavedScreens(userId = DEMO_USER_ID): SavedScreen[] {
  return [
    {
      id: 'sc_demo_0',
      userId,
      name: 'India Quality Compounders',
      filters: { countries: ['IN'], roeMin: 14, debtToEquityMax: 1.0, sortBy: 'roe', sortDir: 'desc' },
      createdAt: new Date((lastTradingDay() - 42) * MS_DAY).toISOString(),
    },
    {
      id: 'sc_demo_1',
      userId,
      name: 'US Mega-Cap Momentum',
      filters: { countries: ['US'], marketCapMin: 2e11, perf52wMin: 15, sortBy: 'perf52w', sortDir: 'desc' },
      createdAt: new Date((lastTradingDay() - 18) * MS_DAY).toISOString(),
    },
    {
      id: 'sc_demo_2',
      userId,
      name: 'Deep Value Screen',
      filters: { peMax: 15, dividendYieldMin: 2, sortBy: 'peRatio', sortDir: 'asc' },
      createdAt: new Date((lastTradingDay() - 7) * MS_DAY).toISOString(),
    },
  ];
}
