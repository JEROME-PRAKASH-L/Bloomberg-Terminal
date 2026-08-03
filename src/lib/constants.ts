/**
 * Platform-wide constants: branding, compliance copy, navigation and keyboard
 * shortcuts. Anything a designer or compliance reviewer might need to change
 * lives here rather than being scattered through components.
 */

import type { Permission } from '@/types/app';

export const APP_NAME = 'FinSphere Pro';
export const APP_TAGLINE = 'Global Market Intelligence Platform';
export const APP_HERO_HEADING = 'Global Markets. Powerful Insights. Smarter Decisions.';
export const APP_HERO_SUBHEADING =
  'A professional financial intelligence platform for market analysis, portfolio tracking, research, reporting, and simulated trading.';

/** The compliance disclaimer required in the footer, reports and asset pages. */
export const DISCLAIMER_TEXT =
  'FinSphere Pro is a demonstration and educational financial-market application. The market information shown may be simulated, delayed, or generated using sample data. This platform does not provide investment, trading, tax, or financial advice. Users should consult a qualified financial professional before making investment decisions.';

export const DEMO_DATA_BADGE = 'Demo Market Data — Not for Real Trading';
export const SIMULATION_BADGE = 'Simulation Only — No Real Money Involved';

/* -------------------------------------------------------------------------- */
/*                                 Navigation                                  */
/* -------------------------------------------------------------------------- */

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  shortcut?: string;
  permission?: Permission;
  badge?: 'new' | 'beta';
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard', shortcut: 'D' },
      { label: 'Market Overview', href: '/markets', icon: 'Globe', shortcut: 'M' },
      { label: 'Watchlists', href: '/watchlists', icon: 'Star', shortcut: 'W' },
      { label: 'Portfolio', href: '/portfolio', icon: 'Briefcase', shortcut: 'P', permission: 'portfolio:read' },
    ],
  },
  {
    label: 'Research',
    items: [
      { label: 'Screener', href: '/screener', icon: 'Filter', shortcut: 'S' },
      { label: 'Heat Map', href: '/heatmap', icon: 'Grid3x3', shortcut: 'H' },
      { label: 'Compare', href: '/compare', icon: 'GitCompare', shortcut: 'C' },
      { label: 'News', href: '/news', icon: 'Newspaper', shortcut: 'N' },
      { label: 'Economic Calendar', href: '/calendar', icon: 'CalendarDays', shortcut: 'E' },
    ],
  },
  {
    label: 'Asset Classes',
    items: [
      { label: 'Forex', href: '/forex', icon: 'DollarSign' },
      { label: 'Cryptocurrency', href: '/crypto', icon: 'Bitcoin' },
      { label: 'Commodities', href: '/commodities', icon: 'Fuel' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { label: 'Reports', href: '/reports', icon: 'FileText', shortcut: 'R', permission: 'reports:generate' },
      { label: 'Paper Trading', href: '/trading', icon: 'CandlestickChart', shortcut: 'T', permission: 'trading:paper' },
      { label: 'Alerts', href: '/alerts', icon: 'Bell', permission: 'alerts:write' },
      { label: 'FinSphere AI', href: '/assistant', icon: 'Sparkles', shortcut: 'A', permission: 'ai:assistant' },
    ],
  },
  {
    label: 'Account',
    items: [
      { label: 'Profile', href: '/profile', icon: 'User' },
      { label: 'Settings', href: '/settings', icon: 'Settings' },
      { label: 'Admin', href: '/admin', icon: 'ShieldCheck', permission: 'admin:panel' },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/*                             Keyboard shortcuts                              */
/* -------------------------------------------------------------------------- */

export interface Shortcut {
  keys: string;
  label: string;
  group: string;
}

export const SHORTCUTS: Shortcut[] = [
  { keys: 'Ctrl / ⌘ + K', label: 'Open command bar and global search', group: 'Global' },
  { keys: '/', label: 'Focus search', group: 'Global' },
  { keys: '?', label: 'Show keyboard shortcuts', group: 'Global' },
  { keys: 'Esc', label: 'Close overlays and panels', group: 'Global' },
  { keys: 'D', label: 'Go to dashboard', group: 'Navigation' },
  { keys: 'M', label: 'Go to market overview', group: 'Navigation' },
  { keys: 'W', label: 'Go to watchlists', group: 'Navigation' },
  { keys: 'P', label: 'Go to portfolio', group: 'Navigation' },
  { keys: 'S', label: 'Go to screener', group: 'Navigation' },
  { keys: 'N', label: 'Go to news', group: 'Navigation' },
  { keys: 'R', label: 'Go to reports', group: 'Navigation' },
  { keys: 'H', label: 'Go to heat map', group: 'Navigation' },
  { keys: 'C', label: 'Go to comparison tool', group: 'Navigation' },
  { keys: 'E', label: 'Go to economic calendar', group: 'Navigation' },
  { keys: 'T', label: 'Go to paper trading', group: 'Navigation' },
  { keys: 'A', label: 'Toggle FinSphere AI panel', group: 'Panels' },
  { keys: 'B', label: 'Toggle sidebar', group: 'Panels' },
  { keys: 'F', label: 'Toggle news panel', group: 'Panels' },
  { keys: 'G', label: 'Toggle theme', group: 'Panels' },
];

/** Single-key navigation map used by the global shortcut handler. */
export const NAV_SHORTCUTS: Record<string, string> = {
  d: '/dashboard',
  m: '/markets',
  w: '/watchlists',
  p: '/portfolio',
  s: '/screener',
  n: '/news',
  r: '/reports',
  h: '/heatmap',
  c: '/compare',
  e: '/calendar',
  t: '/trading',
};

/* -------------------------------------------------------------------------- */
/*                                  Currency                                   */
/* -------------------------------------------------------------------------- */

export const SUPPORTED_CURRENCIES = [
  { code: 'USD', label: 'US Dollar', symbol: '$' },
  { code: 'INR', label: 'Indian Rupee', symbol: '₹' },
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'GBP', label: 'Pound Sterling', symbol: '£' },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥' },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'C$' },
  { code: 'CHF', label: 'Swiss Franc', symbol: 'CHF' },
];

export const SUPPORTED_LANGUAGES = [
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)' },
  { code: 'de-DE', label: 'Deutsch' },
  { code: 'fr-FR', label: 'Français' },
  { code: 'ja-JP', label: '日本語' },
];

/* -------------------------------------------------------------------------- */
/*                                  Pricing                                    */
/* -------------------------------------------------------------------------- */

export interface PricingTier {
  name: string;
  price: string;
  cadence: string;
  description: string;
  features: string[];
  cta: string;
  href: string;
  highlighted?: boolean;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    name: 'Explorer',
    price: 'Free',
    cadence: 'forever',
    description: 'Everything you need to learn the markets and track a personal portfolio.',
    features: [
      'Full market terminal access',
      'Up to 3 watchlists',
      '1 portfolio with unlimited holdings',
      'Interactive charts with 8 indicators',
      'Economic calendar and news feed',
      'FinSphere AI assistant',
      'Paper trading simulator',
    ],
    cta: 'Start free',
    href: '/register',
  },
  {
    name: 'Professional',
    price: '$49',
    cadence: 'per month',
    description: 'Built for analysts and active investors who need depth and speed.',
    features: [
      'Everything in Explorer',
      'Unlimited watchlists and portfolios',
      'Advanced screener with saved screens',
      'Full PDF research report generator',
      'Asset comparison up to 4 instruments',
      'Portfolio risk and attribution analytics',
      'Unlimited price and technical alerts',
      'CSV export across every table',
    ],
    cta: 'Start 14-day trial',
    href: '/register',
    highlighted: true,
  },
  {
    name: 'Institutional',
    price: 'Custom',
    cadence: 'annual',
    description: 'For desks, funds and teaching institutions running multiple seats.',
    features: [
      'Everything in Professional',
      'Multi-seat team workspaces',
      'Role-based access control',
      'Administrator analytics console',
      'White-label report branding',
      'Priority support with named contact',
      'Single sign-on and audit logging',
    ],
    cta: 'Contact sales',
    href: '/contact',
  },
];

/* -------------------------------------------------------------------------- */
/*                                 Marketing                                   */
/* -------------------------------------------------------------------------- */

export interface FeatureHighlight {
  icon: string;
  title: string;
  description: string;
}

export const FEATURE_HIGHLIGHTS: FeatureHighlight[] = [
  {
    icon: 'LayoutDashboard',
    title: 'Customisable Terminal Workspace',
    description:
      'Twenty draggable, resizable widgets across indices, movers, sentiment, sector performance, news and portfolio. Save named layouts and switch between them instantly.',
  },
  {
    icon: 'CandlestickChart',
    title: 'Professional Charting',
    description:
      'Candlestick, line, area and volume charts with moving averages, Bollinger Bands, RSI, MACD, support and resistance detection, crosshair, zoom and full-screen mode.',
  },
  {
    icon: 'Filter',
    title: 'Eighteen-Criteria Screener',
    description:
      'Filter the universe by country, sector, valuation, growth, leverage, technicals and analyst rating. Save screens, export to CSV and push results straight to a watchlist.',
  },
  {
    icon: 'Briefcase',
    title: 'Portfolio Analytics',
    description:
      'Average-cost ledger with realised and unrealised P&L, dividend tracking, brokerage fees, benchmark comparison, volatility, beta, Sharpe ratio and drawdown analysis.',
  },
  {
    icon: 'Sparkles',
    title: 'FinSphere AI Assistant',
    description:
      'Ask about movers, instruments, your portfolio risk or an unfamiliar metric. Every answer is computed from live terminal state, with charts and tables attached.',
  },
  {
    icon: 'FileText',
    title: 'Research Report Generator',
    description:
      'Produce a branded multi-page PDF with cover page, executive summary, vector charts, financial statements, technical analysis, risk assessment and disclaimer.',
  },
  {
    icon: 'Grid3x3',
    title: 'Market Heat Map',
    description:
      'Treemap grouped by sector with box size scaled to market capitalisation and colour to performance, filterable by market, country, sector and timeframe.',
  },
  {
    icon: 'Bell',
    title: 'Alerts and Notifications',
    description:
      'Price, percentage-move, volume, technical, earnings and portfolio alerts, delivered to an in-app notification centre with read state and preferences.',
  },
  {
    icon: 'ShieldCheck',
    title: 'Role-Based Access',
    description:
      'Four roles — Individual Investor, Financial Analyst, Portfolio Manager and Administrator — each with a distinct capability set enforced across the application.',
  },
];

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  company: string;
}

export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      'The information density is what sets it apart. I can see breadth, sector rotation and my portfolio attribution without leaving the dashboard — that is genuinely how a desk works.',
    name: 'Priya Raghunathan',
    role: 'Senior Equity Analyst',
    company: 'Meridian Capital Advisors',
  },
  {
    quote:
      'The report generator saved my team hours a week. Cover page, charts, statements and disclaimer, all correctly formatted, in one click.',
    name: 'Daniel Okonkwo',
    role: 'Portfolio Manager',
    company: 'Northgate Asset Management',
  },
  {
    quote:
      'I use it to teach portfolio construction. Students can build a book, run the risk analytics and see exactly how concentration and beta drive outcomes.',
    name: 'Dr. Elena Lindqvist',
    role: 'Professor of Finance',
    company: 'Stockholm Business School',
  },
  {
    quote:
      'The screener and comparison tooling are quick enough to use during a live call. That is a high bar and most platforms miss it.',
    name: 'Marcus Whitfield',
    role: 'Head of Research',
    company: 'Cardinal Point Partners',
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Is the market data real?',
    answer:
      'No. FinSphere Pro runs on a deterministic market simulation engine that generates prices, fundamentals, news and economic data modelled on well-known instruments. This keeps the platform fully functional for demonstration and education without any market data licensing. The architecture is provider-agnostic, so a live feed can be connected behind the same interfaces.',
  },
  {
    question: 'Do I need an account to try it?',
    answer:
      'No. Select "Launch Demo Terminal" and you get immediate access to every feature with a pre-populated portfolio, watchlists, alerts and paper-trading account. No registration, no credit card.',
  },
  {
    question: 'Can I trade real money on the platform?',
    answer:
      'No. The trading module is a paper-trading simulator using virtual balances. It executes against simulated prices for education and practice only. No orders are ever routed to a real venue.',
  },
  {
    question: 'How is my data stored?',
    answer:
      'When Supabase credentials are configured, your data is stored in Postgres with row-level security policies ensuring you can only read and write your own records. Without credentials the platform runs in Demo Mode and stores everything locally in your browser — nothing leaves your device.',
  },
  {
    question: 'What can the AI assistant actually do?',
    answer:
      'FinSphere AI classifies your question and runs the corresponding analysis against live terminal state. It computes movers, analyses instruments across technicals and fundamentals, decomposes portfolio risk, summarises news flow and explains financial concepts. It is educational and does not provide investment advice.',
  },
  {
    question: 'Which markets are covered?',
    answer:
      'US and Indian equities, global indices, ETFs, cryptocurrencies, foreign exchange pairs, commodities and sovereign bonds — over a hundred instruments across seven asset classes, all cross-linked through search, screening and reporting.',
  },
  {
    question: 'Can I export my analysis?',
    answer:
      'Yes. Every table exports to CSV, and the report generator produces a multi-page vector PDF with cover page, executive summary, charts, financial statements, technical analysis, risk assessment and the compliance disclaimer.',
  },
  {
    question: 'Does it work on mobile?',
    answer:
      'Yes. The layout is fully responsive: the sidebar collapses to a mobile navigation drawer, tables become horizontally scrollable with sticky columns, and the dashboard grid reflows to a single column on small screens.',
  },
];

/* -------------------------------------------------------------------------- */
/*                                   Misc                                      */
/* -------------------------------------------------------------------------- */

export const FOOTER_LINKS = [
  {
    title: 'Platform',
    links: [
      { label: 'Dashboard', href: '/dashboard' },
      { label: 'Market Overview', href: '/markets' },
      { label: 'Screener', href: '/screener' },
      { label: 'Heat Map', href: '/heatmap' },
      { label: 'Paper Trading', href: '/trading' },
    ],
  },
  {
    title: 'Research',
    links: [
      { label: 'News', href: '/news' },
      { label: 'Economic Calendar', href: '/calendar' },
      { label: 'Comparison Tool', href: '/compare' },
      { label: 'Report Generator', href: '/reports' },
      { label: 'FinSphere AI', href: '/assistant' },
    ],
  },
  {
    title: 'Markets',
    links: [
      { label: 'Forex', href: '/forex' },
      { label: 'Cryptocurrency', href: '/crypto' },
      { label: 'Commodities', href: '/commodities' },
      { label: 'Watchlists', href: '/watchlists' },
      { label: 'Portfolio', href: '/portfolio' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms & Conditions', href: '/terms' },
    ],
  },
];

export const WIDGET_CATALOGUE: { id: string; label: string; description: string; icon: string }[] = [
  { id: 'market-summary', label: 'Market Summary', description: 'Headline cross-asset strip', icon: 'Activity' },
  { id: 'indices', label: 'Major Indices', description: 'Global benchmark table', icon: 'Globe' },
  { id: 'gainers', label: 'Top Gainers', description: 'Strongest performers today', icon: 'TrendingUp' },
  { id: 'losers', label: 'Top Losers', description: 'Weakest performers today', icon: 'TrendingDown' },
  { id: 'most-active', label: 'Most Active', description: 'Highest traded value', icon: 'BarChart3' },
  { id: 'crypto', label: 'Cryptocurrency', description: 'Digital asset prices', icon: 'Bitcoin' },
  { id: 'forex', label: 'Forex', description: 'Major currency pairs', icon: 'DollarSign' },
  { id: 'commodities', label: 'Commodities', description: 'Metals, energy, agriculture', icon: 'Fuel' },
  { id: 'bonds', label: 'Bond Yields', description: 'Sovereign yield curve', icon: 'Landmark' },
  { id: 'indicators', label: 'Economic Indicators', description: 'Macro data points', icon: 'Gauge' },
  { id: 'sentiment', label: 'Market Sentiment', description: 'Fear & greed composite', icon: 'Compass' },
  { id: 'sectors', label: 'Sector Performance', description: 'Capitalisation-weighted returns', icon: 'PieChart' },
  { id: 'heatmap', label: 'Heat Map', description: 'Sector treemap preview', icon: 'Grid3x3' },
  { id: 'news', label: 'Latest News', description: 'Live headline feed', icon: 'Newspaper' },
  { id: 'watchlist', label: 'Watchlist', description: 'Your tracked instruments', icon: 'Star' },
  { id: 'portfolio', label: 'Portfolio Summary', description: 'Value, P&L and allocation', icon: 'Briefcase' },
  { id: 'earnings', label: 'Upcoming Earnings', description: 'Next reporting dates', icon: 'CalendarClock' },
  { id: 'calendar', label: 'Economic Calendar', description: 'Macro release schedule', icon: 'CalendarDays' },
  { id: 'alerts', label: 'Recent Alerts', description: 'Triggered and active alerts', icon: 'Bell' },
  { id: 'performance-chart', label: 'Performance Chart', description: 'Interactive index chart', icon: 'LineChart' },
];
