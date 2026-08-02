/**
 * Global search + command palette resolution.
 *
 * Scoring is deliberately biased towards exact symbol matches, then prefix
 * matches, then fuzzy subsequence matches — the ranking a trader expects when
 * typing "aap" and wanting AAPL first, not "Asian Paints".
 */

import type { AssetType, NewsArticle, Quote } from '@/types/market';
import { ASSETS, COUNTRY_FLAGS } from './universe';
import { getQuote } from './quotes';
import { getNewsPool } from './news';
import { getEconomicEvents } from './calendar';

export type SearchResultKind = 'asset' | 'news' | 'event' | 'command' | 'page';

export interface SearchResult {
  kind: SearchResultKind;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  /** Asset-only enrichment used to render the price column. */
  quote?: Quote;
  assetType?: AssetType;
  flag?: string;
  exchange?: string;
  score: number;
  /** Command-only: an action id resolved by the palette. */
  action?: string;
  icon?: string;
  keywords?: string[];
}

/* -------------------------------------------------------------------------- */
/*                                   Scoring                                   */
/* -------------------------------------------------------------------------- */

/** Case-insensitive subsequence test used for fuzzy matching. */
function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

function scoreText(query: string, text: string, weight = 1): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  if (t === q) return 1000 * weight;
  if (t.startsWith(q)) return (600 - (t.length - q.length)) * weight;
  const idx = t.indexOf(q);
  if (idx >= 0) return (380 - idx * 4 - (t.length - q.length) * 0.5) * weight;
  if (isSubsequence(q, t)) return (140 - t.length * 0.3) * weight;
  return 0;
}

/* -------------------------------------------------------------------------- */
/*                                  Commands                                   */
/* -------------------------------------------------------------------------- */

export interface CommandDefinition {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  icon: string;
  keywords: string[];
  /** Optional non-navigation action handled by the palette. */
  action?: string;
  group: 'Navigation' | 'Actions' | 'Markets' | 'Account';
}

export const COMMANDS: CommandDefinition[] = [
  { id: 'cmd-dashboard', title: 'Open Dashboard', subtitle: 'Your customisable market workspace', href: '/dashboard', icon: 'LayoutDashboard', keywords: ['home', 'workspace', 'widgets'], group: 'Navigation' },
  { id: 'cmd-markets', title: 'Market Overview', subtitle: 'Indices, movers, breadth and sentiment', href: '/markets', icon: 'Globe', keywords: ['overview', 'indices', 'global'], group: 'Navigation' },
  { id: 'cmd-portfolio', title: 'Open Portfolio', subtitle: 'Holdings, performance and allocation', href: '/portfolio', icon: 'Briefcase', keywords: ['holdings', 'positions', 'pnl'], group: 'Navigation' },
  { id: 'cmd-watchlist', title: 'Open Watchlists', subtitle: 'Track instruments and set targets', href: '/watchlists', icon: 'Star', keywords: ['watch', 'favourites', 'lists'], group: 'Navigation' },
  { id: 'cmd-screener', title: 'Open Stock Screener', subtitle: 'Filter the universe on 18 criteria', href: '/screener', icon: 'Filter', keywords: ['screen', 'filter', 'scan'], group: 'Navigation' },
  { id: 'cmd-news', title: 'Open News', subtitle: 'Categorised feed with sentiment tagging', href: '/news', icon: 'Newspaper', keywords: ['headlines', 'feed', 'stories'], group: 'Navigation' },
  { id: 'cmd-heatmap', title: 'View Market Heat Map', subtitle: 'Sector-grouped treemap by market cap', href: '/heatmap', icon: 'Grid3x3', keywords: ['treemap', 'map', 'sectors'], group: 'Markets' },
  { id: 'cmd-forex', title: 'View Forex Market', subtitle: 'Major pairs, crosses and converter', href: '/forex', icon: 'DollarSign', keywords: ['fx', 'currency', 'pairs'], group: 'Markets' },
  { id: 'cmd-crypto', title: 'View Cryptocurrency', subtitle: 'Digital asset prices and dominance', href: '/crypto', icon: 'Bitcoin', keywords: ['bitcoin', 'digital', 'coins'], group: 'Markets' },
  { id: 'cmd-commodities', title: 'View Commodities', subtitle: 'Metals, energy and agriculture', href: '/commodities', icon: 'Fuel', keywords: ['gold', 'oil', 'metals'], group: 'Markets' },
  { id: 'cmd-calendar', title: 'Open Economic Calendar', subtitle: 'Macro releases and earnings dates', href: '/calendar', icon: 'CalendarDays', keywords: ['events', 'macro', 'releases'], group: 'Markets' },
  { id: 'cmd-gainers', title: 'View Top Gainers', subtitle: "Today's strongest performers", href: '/markets?view=gainers', icon: 'TrendingUp', keywords: ['winners', 'up', 'movers'], group: 'Markets' },
  { id: 'cmd-losers', title: 'View Top Losers', subtitle: "Today's weakest performers", href: '/markets?view=losers', icon: 'TrendingDown', keywords: ['decliners', 'down', 'movers'], group: 'Markets' },
  { id: 'cmd-compare', title: 'Compare Assets', subtitle: 'Side-by-side analysis of up to four names', href: '/compare', icon: 'GitCompare', keywords: ['versus', 'vs', 'comparison'], group: 'Actions' },
  { id: 'cmd-report', title: 'Generate Report', subtitle: 'Build a professional PDF research note', href: '/reports', icon: 'FileText', keywords: ['pdf', 'research', 'export'], group: 'Actions' },
  { id: 'cmd-trading', title: 'Open Paper Trading', subtitle: 'Simulated order entry and positions', href: '/trading', icon: 'CandlestickChart', keywords: ['simulator', 'orders', 'practice'], group: 'Actions' },
  { id: 'cmd-alerts', title: 'Manage Alerts', subtitle: 'Price, volume and technical triggers', href: '/alerts', icon: 'Bell', keywords: ['notifications', 'triggers'], group: 'Actions' },
  { id: 'cmd-assistant', title: 'Ask FinSphere AI', subtitle: 'Market analysis in natural language', href: '/assistant', icon: 'Sparkles', keywords: ['ai', 'chat', 'assistant'], group: 'Actions' },
  { id: 'cmd-toggle-theme', title: 'Toggle Theme', subtitle: 'Switch between dark and light terminal', href: '#', icon: 'SunMoon', keywords: ['dark', 'light', 'appearance'], action: 'toggle-theme', group: 'Account' },
  { id: 'cmd-profile', title: 'Open Profile', subtitle: 'Account details and activity', href: '/profile', icon: 'User', keywords: ['account', 'me'], group: 'Account' },
  { id: 'cmd-settings', title: 'Open Settings', subtitle: 'Preferences, notifications and data', href: '/settings', icon: 'Settings', keywords: ['preferences', 'config'], group: 'Account' },
  { id: 'cmd-admin', title: 'Open Admin Dashboard', subtitle: 'Platform analytics and user management', href: '/admin', icon: 'ShieldCheck', keywords: ['administration', 'manage'], group: 'Account' },
  { id: 'cmd-logout', title: 'Sign Out', subtitle: 'End your terminal session', href: '#', icon: 'LogOut', keywords: ['logout', 'exit', 'signout'], action: 'logout', group: 'Account' },
];

/* -------------------------------------------------------------------------- */
/*                                   Search                                    */
/* -------------------------------------------------------------------------- */

export interface SearchOptions {
  limit?: number;
  kinds?: SearchResultKind[];
  includeQuotes?: boolean;
}

export function search(query: string, options: SearchOptions = {}): SearchResult[] {
  const limit = options.limit ?? 20;
  const kinds = options.kinds ?? (['asset', 'command', 'news', 'event'] as SearchResultKind[]);
  const q = query.trim();
  const results: SearchResult[] = [];

  if (!q) {
    // Empty query → surface the default command set.
    return COMMANDS.slice(0, limit).map((c) => ({
      kind: 'command' as const,
      id: c.id,
      title: c.title,
      subtitle: c.subtitle,
      href: c.href,
      score: 0,
      action: c.action,
      icon: c.icon,
      keywords: c.keywords,
    }));
  }

  if (kinds.includes('asset')) {
    for (const asset of ASSETS) {
      const score = Math.max(
        scoreText(q, asset.symbol, 1.6),
        scoreText(q, asset.name, 1.0),
        scoreText(q, asset.industry, 0.35),
        scoreText(q, asset.sector, 0.3),
        ...asset.tags.map((t) => scoreText(q, t, 0.3)),
      );
      if (score <= 0) continue;
      results.push({
        kind: 'asset',
        id: asset.symbol,
        title: asset.symbol,
        subtitle: asset.name,
        href: `/markets/${encodeURIComponent(asset.symbol)}`,
        quote: options.includeQuotes === false ? undefined : getQuote(asset.symbol),
        assetType: asset.type,
        flag: COUNTRY_FLAGS[asset.country],
        exchange: asset.exchange,
        score: score + Math.log10(Math.max(10, asset.marketCap)) * 4,
      });
    }
  }

  if (kinds.includes('command')) {
    for (const c of COMMANDS) {
      const score = Math.max(
        scoreText(q, c.title, 1.1),
        scoreText(q, c.subtitle, 0.4),
        ...c.keywords.map((k) => scoreText(q, k, 0.9)),
      );
      if (score <= 0) continue;
      results.push({
        kind: 'command',
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        href: c.href,
        score: score * 0.95,
        action: c.action,
        icon: c.icon,
        keywords: c.keywords,
      });
    }
  }

  if (kinds.includes('news')) {
    const pool = getNewsPool().slice(0, 80);
    for (const article of pool) {
      const score = Math.max(scoreText(q, article.headline, 0.8), scoreText(q, article.category, 0.5));
      if (score <= 0) continue;
      results.push({
        kind: 'news',
        id: article.id,
        title: article.headline,
        subtitle: `${article.source} · ${article.category}`,
        href: `/news/${article.id}`,
        score: score * 0.7,
      });
    }
  }

  if (kinds.includes('event')) {
    const events = getEconomicEvents().slice(0, 200);
    for (const e of events) {
      const score = Math.max(scoreText(q, e.name, 0.7), scoreText(q, e.type, 0.5));
      if (score <= 0) continue;
      results.push({
        kind: 'event',
        id: e.id,
        title: e.name,
        subtitle: `${e.date} · ${e.time} · ${e.type}`,
        href: `/calendar?event=${e.id}`,
        flag: COUNTRY_FLAGS[e.country],
        score: score * 0.6,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Quick symbol resolution used by the AI assistant and deep links. */
export function resolveSymbol(input: string): string | null {
  const upper = input.trim().toUpperCase();
  const exact = ASSETS.find((a) => a.symbol === upper);
  if (exact) return exact.symbol;
  const hits = search(input, { limit: 1, kinds: ['asset'], includeQuotes: false });
  return hits[0]?.id ?? null;
}

/** Related news for search-result previews. */
export function previewNews(symbol: string, limit = 3): NewsArticle[] {
  return getNewsPool()
    .filter((a) => a.relatedSymbols.includes(symbol.toUpperCase()))
    .slice(0, limit);
}
