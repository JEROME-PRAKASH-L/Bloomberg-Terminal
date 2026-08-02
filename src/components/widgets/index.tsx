'use client';

/**
 * Dashboard widget registry.
 *
 * Every widget is a self-contained component that reads live market state.
 * `WIDGET_REGISTRY` maps a `WidgetId` to its renderer plus metadata, so the
 * dashboard, the "add widget" catalogue and layout persistence all stay in
 * sync from a single source of truth.
 */

import { useMemo } from 'react';
import Link from 'next/link';
import * as Icons from 'lucide-react';
import type { WidgetId } from '@/types/app';
import {
  bondYields,
  economicIndicators,
  getQuotes,
  heatmapNodes,
  marketBreadth,
  mostActive,
  sectorPerformance,
  sentimentGauge,
  topGainers,
  topLosers,
  yieldCurveSpread,
} from '@/lib/market/quotes';
import { HEADLINE_INDICES } from '@/lib/market/universe';
import { getNewsPool } from '@/lib/market/news';
import { upcomingEarnings } from '@/lib/market/fundamentals';
import { upcomingHighImpact } from '@/lib/market/calendar';
import { getSeries } from '@/lib/market/series';
import { valuePortfolio } from '@/lib/market/portfolio';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useLiveQuotes, useMounted } from '@/hooks/useMarketData';
import { QuoteTable } from '@/components/market/QuoteTable';
import { ChangePill, PriceChange } from '@/components/market/PriceChange';
import { AnimatedNumber } from '@/components/market/AnimatedNumber';
import { GaugeArc, RatioBar, Sparkline } from '@/components/charts/Sparkline';
import { PriceChart } from '@/components/charts/PriceChart';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils/cn';
import {
  formatCompact,
  formatDate,
  formatNumber,
  formatPercent,
  formatPrice,
  formatRelativeTime,
  truncate,
} from '@/lib/utils/format';

type IconName = keyof typeof Icons;

export interface WidgetDefinition {
  id: WidgetId;
  label: string;
  description: string;
  icon: string;
  defaultW: number;
  defaultH: number;
  render: () => React.ReactNode;
  href?: string;
}

/* -------------------------------------------------------------------------- */
/*                              Shared fragments                               */
/* -------------------------------------------------------------------------- */

function StatTile({
  label,
  value,
  change,
  tone,
}: {
  label: string;
  value: string;
  change?: number;
  tone?: 'up' | 'down' | 'neutral';
}) {
  return (
    <div className="min-w-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5">
      <p className="label-xs truncate">{label}</p>
      <p
        className={cn(
          'num mt-0.5 truncate text-[13px] font-semibold',
          tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]',
        )}
      >
        {value}
      </p>
      {change != null && <ChangePill value={change} size="xs" className="mt-0.5" />}
    </div>
  );
}

function ScrollList({ children }: { children: React.ReactNode }) {
  return <div className="h-full overflow-y-auto">{children}</div>;
}

/* -------------------------------------------------------------------------- */
/*                                  Widgets                                    */
/* -------------------------------------------------------------------------- */

function MarketSummaryWidget() {
  const quotes = useLiveQuotes(['SPX', 'NDX', 'NIFTY', 'US10Y', 'BTC', 'XAUUSD', 'WTI', 'DXY']);
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-8">
      {quotes.map((q) => (
        <Link key={q.symbol} href={`/markets/${q.symbol}`} className="min-w-0">
          <StatTile
            label={q.symbol}
            value={q.type === 'bond' ? `${q.price.toFixed(3)}%` : formatPrice(q.price, q.currency)}
            change={q.changePercent}
          />
        </Link>
      ))}
    </div>
  );
}

function IndicesWidget() {
  return (
    <QuoteTable
      symbols={HEADLINE_INDICES}
      columns={['symbol', 'name', 'price', 'change', 'changePercent', 'dayHigh', 'dayLow', 'sparkline']}
      dense
    />
  );
}

function MoversWidget({ kind }: { kind: 'gainers' | 'losers' | 'active' }) {
  const symbols = useMemo(() => {
    const rows =
      kind === 'gainers' ? topGainers({ limit: 12 }) : kind === 'losers' ? topLosers({ limit: 12 }) : mostActive({ limit: 12 });
    return rows.map((q) => q.symbol);
  }, [kind]);

  return (
    <QuoteTable
      symbols={symbols}
      columns={['symbol', 'price', 'changePercent', 'volume', 'sparkline']}
      dense
      defaultSort={kind === 'losers' ? { key: 'changePercent', dir: 'asc' } : { key: kind === 'active' ? 'volume' : 'changePercent', dir: 'desc' }}
    />
  );
}

function CryptoWidget() {
  const symbols = useMemo(
    () => ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'AVAX', 'DOGE', 'LINK', 'DOT'],
    [],
  );
  return <QuoteTable symbols={symbols} columns={['symbol', 'price', 'changePercent', 'marketCap', 'sparkline']} dense />;
}

function ForexWidget() {
  const symbols = useMemo(() => ['EURUSD', 'GBPUSD', 'USDJPY', 'USDINR', 'AUDUSD', 'USDCAD', 'DXY'], []);
  return <QuoteTable symbols={symbols} columns={['symbol', 'price', 'change', 'changePercent']} dense />;
}

function CommoditiesWidget() {
  const symbols = useMemo(() => ['XAUUSD', 'XAGUSD', 'WTI', 'BRENT', 'NATGAS', 'COPPER'], []);
  return <QuoteTable symbols={symbols} columns={['symbol', 'price', 'changePercent']} dense />;
}

function BondsWidget() {
  const bonds = useMemo(() => bondYields(), []);
  const spread = useMemo(() => yieldCurveSpread(), []);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5">
        <span className="label-xs">US 2s10s Spread</span>
        <span className={cn('num text-[13px] font-semibold', spread >= 0 ? 'text-up' : 'text-down')}>
          {spread >= 0 ? '+' : ''}
          {spread} bps
        </span>
      </div>
      <ScrollList>
        <table className="w-full text-[11.5px]">
          <tbody>
            {bonds.map((b) => (
              <tr key={b.symbol} className="border-b border-[var(--border-subtle)] last:border-0">
                <td className="py-1">
                  <Link href={`/markets/${b.symbol}`} className="font-semibold hover:text-[var(--accent)]">
                    {b.symbol}
                  </Link>
                  <span className="ml-1.5 text-[10px] text-[var(--text-tertiary)]">{b.maturity}</span>
                </td>
                <td className="num py-1 text-right font-semibold">{b.yield.toFixed(3)}%</td>
                <td className={cn('num py-1 pl-2 text-right', b.change >= 0 ? 'text-up' : 'text-down')}>
                  {b.change >= 0 ? '+' : ''}
                  {(b.change * 100).toFixed(1)}bp
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollList>
    </div>
  );
}

function IndicatorsWidget() {
  const indicators = useMemo(() => economicIndicators(), []);
  return (
    <ScrollList>
      <table className="w-full text-[11.5px]">
        <tbody>
          {indicators.map((i) => (
            <tr key={`${i.country}-${i.name}`} className="border-b border-[var(--border-subtle)] last:border-0">
              <td className="py-1">
                <span className="font-medium text-[var(--text-primary)]">{i.name}</span>
                <span className="ml-1.5 rounded bg-[var(--bg-elevated)] px-1 text-[9px] text-[var(--text-tertiary)]">
                  {i.country}
                </span>
              </td>
              <td className="num py-1 text-right font-semibold">
                {i.value}
                {i.unit === '%' ? '%' : ''}
              </td>
              <td
                className={cn(
                  'num py-1 pl-2 text-right text-[10.5px]',
                  i.trend === 'up' ? 'text-up' : i.trend === 'down' ? 'text-down' : 'text-flat',
                )}
              >
                {i.change > 0 ? '+' : ''}
                {i.change}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollList>
  );
}

function SentimentWidget() {
  const gauge = useMemo(() => sentimentGauge(), []);
  const breadth = useMemo(() => marketBreadth(), []);

  return (
    <div className="flex h-full flex-col items-center">
      <GaugeArc value={gauge.score} label={gauge.label} sublabel="Fear & Greed composite" />

      <div className="mt-1 grid w-full grid-cols-3 gap-1.5">
        <StatTile label="Prev Close" value={String(gauge.previousClose)} />
        <StatTile label="1 Week Ago" value={String(gauge.weekAgo)} />
        <StatTile label="1 Month Ago" value={String(gauge.monthAgo)} />
      </div>

      <div className="mt-2 w-full">
        <div className="mb-1 flex items-center justify-between text-[10.5px]">
          <span className="text-up">{breadth.advancers} advancing</span>
          <span className="text-down">{breadth.decliners} declining</span>
        </div>
        <RatioBar
          segments={[
            { value: breadth.advancers, color: 'var(--up)', label: 'Advancers' },
            { value: breadth.unchanged, color: 'var(--flat)', label: 'Unchanged' },
            { value: breadth.decliners, color: 'var(--down)', label: 'Decliners' },
          ]}
        />
      </div>

      <div className="mt-2 w-full flex-1 overflow-y-auto">
        {gauge.components.map((c) => (
          <div key={c.name} className="mb-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="truncate text-[var(--text-secondary)]" title={c.description}>
                {c.name}
              </span>
              <span className="num font-semibold text-[var(--text-primary)]">{c.score}</span>
            </div>
            <div className="mt-0.5 h-1 rounded-full bg-[var(--bg-elevated)]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${c.score}%`,
                  background: c.score >= 56 ? 'var(--up)' : c.score >= 45 ? 'var(--flat)' : 'var(--down)',
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SectorsWidget() {
  const sectors = useMemo(() => sectorPerformance(), []);
  const max = Math.max(...sectors.map((s) => Math.abs(s.changePercent)), 0.1);

  return (
    <ScrollList>
      {sectors.map((s) => (
        <div key={s.sector} className="mb-1.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="truncate text-[var(--text-secondary)]">{s.sector}</span>
            <span className={cn('num font-semibold', s.changePercent >= 0 ? 'text-up' : 'text-down')}>
              {formatPercent(s.changePercent)}
            </span>
          </div>
          <div className="mt-0.5 flex h-1.5 items-center">
            <div className="flex h-full w-1/2 justify-end">
              {s.changePercent < 0 && (
                <div
                  className="h-full rounded-l-sm bg-[var(--down)] transition-all duration-500"
                  style={{ width: `${(Math.abs(s.changePercent) / max) * 100}%` }}
                />
              )}
            </div>
            <div className="h-full w-px bg-[var(--border-strong)]" />
            <div className="h-full w-1/2">
              {s.changePercent >= 0 && (
                <div
                  className="h-full rounded-r-sm bg-[var(--up)] transition-all duration-500"
                  style={{ width: `${(s.changePercent / max) * 100}%` }}
                />
              )}
            </div>
          </div>
          <p className="mt-0.5 text-[9.5px] text-[var(--text-tertiary)]">
            {s.advancers}↑ {s.decliners}↓ · leaders {s.leaders.slice(0, 2).join(', ')}
          </p>
        </div>
      ))}
    </ScrollList>
  );
}

function HeatmapWidget() {
  const nodes = useMemo(() => heatmapNodes({ types: ['stock'] }).slice(0, 42), []);
  const maxCap = Math.max(...nodes.map((n) => n.marketCap), 1);

  return (
    <div className="flex h-full flex-col">
      <div className="grid flex-1 auto-rows-fr grid-cols-6 gap-[2px] overflow-hidden">
        {nodes.map((n) => {
          const intensity = Math.min(1, Math.abs(n.changePercent) / 3.2);
          const bg =
            n.changePercent > 0.05
              ? `color-mix(in srgb, var(--up) ${18 + intensity * 62}%, var(--bg-panel-2))`
              : n.changePercent < -0.05
                ? `color-mix(in srgb, var(--down) ${18 + intensity * 62}%, var(--bg-panel-2))`
                : 'var(--bg-elevated)';
          const big = n.marketCap / maxCap > 0.35;
          return (
            <Link
              key={n.symbol}
              href={`/markets/${n.symbol}`}
              title={`${n.name} · ${formatPrice(n.price, 'USD')} · ${formatPercent(n.changePercent)} · cap ${formatCompact(n.marketCap)}`}
              style={{ background: bg }}
              className={cn(
                'flex flex-col items-center justify-center overflow-hidden rounded-[2px] px-0.5 transition-transform hover:z-10 hover:scale-[1.06] hover:ring-1 hover:ring-[var(--accent)]',
                big && 'col-span-2',
              )}
            >
              <span className="truncate text-[9.5px] font-bold text-white/95">{n.symbol}</span>
              <span className="num text-[8.5px] text-white/85">{formatPercent(n.changePercent)}</span>
            </Link>
          );
        })}
      </div>
      <Link href="/heatmap" className="mt-1.5 text-center text-[10.5px] font-semibold text-[var(--accent)] hover:underline">
        Open full heat map →
      </Link>
    </div>
  );
}

function NewsWidget() {
  const articles = useMemo(() => getNewsPool().slice(0, 14), []);
  const mounted = useMounted();

  return (
    <ScrollList>
      {articles.map((a) => (
        <Link
          key={a.id}
          href={`/news/${a.id}`}
          className="block border-b border-[var(--border-subtle)] py-1.5 last:border-0 hover:bg-[var(--bg-hover)]"
        >
          <div className="flex items-start gap-2">
            <span
              className={cn(
                'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                a.sentiment === 'positive' ? 'bg-[var(--up)]' : a.sentiment === 'negative' ? 'bg-[var(--down)]' : 'bg-[var(--flat)]',
              )}
            />
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium leading-snug text-[var(--text-primary)]">
                {truncate(a.headline, 96)}
              </p>
              <p className="mt-0.5 text-[9.5px] text-[var(--text-tertiary)]">
                {a.source} · {a.category}
                {mounted ? ` · ${formatRelativeTime(a.publishedAt)}` : ''}
              </p>
            </div>
          </div>
        </Link>
      ))}
    </ScrollList>
  );
}

function WatchlistWidget() {
  const watchlists = useWorkspaceStore((s) => s.watchlists);
  const symbols = useMemo(() => {
    const primary = watchlists.find((w) => w.isDefault) ?? watchlists[0];
    return primary?.items.map((i) => i.symbol) ?? [];
  }, [watchlists]);

  if (!symbols.length) {
    return (
      <EmptyState
        compact
        icon={<Icons.Star className="h-4 w-4" />}
        title="No watchlist yet"
        description="Add instruments to track them here."
        action={
          <Link href="/watchlists">
            <Button size="sm" variant="primary">Create a watchlist</Button>
          </Link>
        }
      />
    );
  }

  return <QuoteTable symbols={symbols} columns={['symbol', 'price', 'changePercent', 'sparkline']} dense />;
}

function PortfolioWidget() {
  const portfolios = useWorkspaceStore((s) => s.portfolios);
  const activeId = useWorkspaceStore((s) => s.activePortfolioId);
  const summary = useMemo(() => {
    const p = portfolios.find((x) => x.id === activeId) ?? portfolios[0];
    return p ? valuePortfolio(p) : null;
  }, [portfolios, activeId]);

  if (!summary) {
    return (
      <EmptyState
        compact
        icon={<Icons.Briefcase className="h-4 w-4" />}
        title="No portfolio"
        description="Create a portfolio to track performance."
        action={
          <Link href="/portfolio">
            <Button size="sm" variant="primary">Open portfolio</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-2 gap-1.5">
        <StatTile label="Total Value" value={formatPrice(summary.totalValue, summary.baseCurrency)} />
        <StatTile
          label="Day Change"
          value={formatPrice(summary.dayChange, summary.baseCurrency)}
          tone={summary.dayChange >= 0 ? 'up' : 'down'}
          change={summary.dayChangePercent}
        />
        <StatTile
          label="Total P&L"
          value={formatPrice(summary.totalPL, summary.baseCurrency)}
          tone={summary.totalPL >= 0 ? 'up' : 'down'}
          change={summary.totalPLPercent}
        />
        <StatTile label="Risk Score" value={`${summary.riskScore}/100`} tone={summary.riskScore > 60 ? 'down' : 'up'} />
      </div>

      <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
        <p className="label-xs mb-1">Top Holdings</p>
        <table className="w-full text-[11px]">
          <tbody>
            {summary.holdings.slice(0, 7).map((h) => (
              <tr key={h.symbol} className="border-b border-[var(--border-subtle)] last:border-0">
                <td className="py-1">
                  <Link href={`/markets/${h.symbol}`} className="font-semibold hover:text-[var(--accent)]">
                    {h.symbol}
                  </Link>
                </td>
                <td className="num py-1 text-right text-[var(--text-secondary)]">{h.weight.toFixed(1)}%</td>
                <td className="num py-1 pl-2 text-right">
                  <ChangePill value={h.unrealizedPLPercent} size="xs" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Link href="/portfolio" className="mt-1.5 text-center text-[10.5px] font-semibold text-[var(--accent)] hover:underline">
        Open portfolio →
      </Link>
    </div>
  );
}

function EarningsWidget() {
  const earnings = useMemo(() => upcomingEarnings(10), []);
  return (
    <ScrollList>
      <table className="w-full text-[11.5px]">
        <tbody>
          {earnings.map((e) => (
            <tr key={`${e.symbol}-${e.reportDate}`} className="border-b border-[var(--border-subtle)] last:border-0">
              <td className="py-1">
                <Link href={`/markets/${e.symbol}`} className="font-semibold hover:text-[var(--accent)]">
                  {e.symbol}
                </Link>
                <span className="ml-1.5 hidden text-[10px] text-[var(--text-tertiary)] sm:inline">
                  {truncate(e.name, 22)}
                </span>
              </td>
              <td className="py-1 text-right text-[10.5px] text-[var(--text-secondary)]">{formatDate(e.reportDate)}</td>
              <td className="num py-1 pl-2 text-right text-[10.5px] text-[var(--text-tertiary)]">
                Est {e.epsEstimate.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollList>
  );
}

function CalendarWidget() {
  const events = useMemo(() => upcomingHighImpact(10), []);
  return (
    <ScrollList>
      {events.map((e) => (
        <Link
          key={e.id}
          href={`/calendar?event=${e.id}`}
          className="flex items-start gap-2 border-b border-[var(--border-subtle)] py-1.5 last:border-0 hover:bg-[var(--bg-hover)]"
        >
          <span className="mt-0.5 shrink-0 rounded border border-[var(--down)]/40 bg-[var(--down-soft)] px-1 text-[8.5px] font-bold uppercase text-[var(--down)]">
            High
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11.5px] font-medium text-[var(--text-primary)]">{e.name}</span>
            <span className="block text-[9.5px] text-[var(--text-tertiary)]">
              {e.country} · {formatDate(e.date)} {e.time} · forecast {e.forecast ?? '—'}
            </span>
          </span>
        </Link>
      ))}
    </ScrollList>
  );
}

function AlertsWidget() {
  const alerts = useWorkspaceStore((s) => s.alerts);
  const mounted = useMounted();

  if (!alerts.length) {
    return (
      <EmptyState
        compact
        icon={<Icons.Bell className="h-4 w-4" />}
        title="No alerts"
        description="Create price, volume or technical alerts."
        action={
          <Link href="/alerts">
            <Button size="sm" variant="primary">Create alert</Button>
          </Link>
        }
      />
    );
  }

  return (
    <ScrollList>
      {alerts.slice(0, 10).map((a) => (
        <div key={a.id} className="flex items-center gap-2 border-b border-[var(--border-subtle)] py-1.5 last:border-0">
          <Badge tone={a.status === 'triggered' ? 'warning' : a.status === 'active' ? 'up' : 'outline'} className="shrink-0 px-1 py-0 text-[8.5px]">
            {a.status}
          </Badge>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium text-[var(--text-primary)]">
              {a.symbol} · {a.type.replace(/_/g, ' ')}
            </p>
            <p className="truncate text-[9.5px] text-[var(--text-tertiary)]">
              {a.note ?? `Threshold ${a.threshold}`}
              {a.triggeredAt && mounted ? ` · ${formatRelativeTime(a.triggeredAt)}` : ''}
            </p>
          </div>
          <span className="num shrink-0 text-[10.5px] text-[var(--text-secondary)]">
            {a.threshold > 0 ? formatNumber(a.threshold, a.threshold > 1000 ? 0 : 2) : '—'}
          </span>
        </div>
      ))}
    </ScrollList>
  );
}

function PerformanceChartWidget() {
  const candles = useMemo(() => getSeries('SPX', '6M'), []);
  const quotes = useLiveQuotes(['SPX']);
  const q = quotes[0];

  return (
    <div className="flex h-full flex-col">
      <div className="mb-1 flex items-baseline gap-2 px-1">
        <span className="text-[13px] font-semibold">S&P 500</span>
        {q && (
          <>
            <AnimatedNumber value={q.price} format={(v) => formatNumber(v, 2)} className="text-[13px]" />
            <PriceChange changePercent={q.changePercent} change={q.change} size="xs" />
          </>
        )}
        <Link href="/markets/SPX" className="ml-auto text-[10.5px] font-semibold text-[var(--accent)] hover:underline">
          Detail →
        </Link>
      </div>
      <div className="min-h-0 flex-1">
        <PriceChart
          candles={candles}
          type="area"
          symbol="SPX"
          height={210}
          indicators={{ volume: false, sma50: true, sma200: false }}
          showToolbar={false}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Registry                                   */
/* -------------------------------------------------------------------------- */

export const WIDGET_REGISTRY: Record<WidgetId, WidgetDefinition> = {
  'market-summary': { id: 'market-summary', label: 'Market Summary', description: 'Headline cross-asset strip', icon: 'Activity', defaultW: 12, defaultH: 3, render: () => <MarketSummaryWidget /> },
  indices: { id: 'indices', label: 'Major Indices', description: 'Global benchmark table', icon: 'Globe', defaultW: 8, defaultH: 7, render: () => <IndicesWidget />, href: '/markets' },
  gainers: { id: 'gainers', label: 'Top Gainers', description: "Today's strongest performers", icon: 'TrendingUp', defaultW: 4, defaultH: 7, render: () => <MoversWidget kind="gainers" />, href: '/markets?view=gainers' },
  losers: { id: 'losers', label: 'Top Losers', description: "Today's weakest performers", icon: 'TrendingDown', defaultW: 4, defaultH: 7, render: () => <MoversWidget kind="losers" />, href: '/markets?view=losers' },
  'most-active': { id: 'most-active', label: 'Most Active', description: 'Highest traded value', icon: 'BarChart3', defaultW: 4, defaultH: 7, render: () => <MoversWidget kind="active" />, href: '/markets?view=active' },
  crypto: { id: 'crypto', label: 'Cryptocurrency', description: 'Digital asset prices', icon: 'Bitcoin', defaultW: 4, defaultH: 7, render: () => <CryptoWidget />, href: '/crypto' },
  forex: { id: 'forex', label: 'Forex', description: 'Major currency pairs', icon: 'DollarSign', defaultW: 4, defaultH: 6, render: () => <ForexWidget />, href: '/forex' },
  commodities: { id: 'commodities', label: 'Commodities', description: 'Metals, energy, agriculture', icon: 'Fuel', defaultW: 3, defaultH: 7, render: () => <CommoditiesWidget />, href: '/commodities' },
  bonds: { id: 'bonds', label: 'Bond Yields', description: 'Sovereign yield curve', icon: 'Landmark', defaultW: 4, defaultH: 6, render: () => <BondsWidget /> },
  indicators: { id: 'indicators', label: 'Economic Indicators', description: 'Macro data points', icon: 'Gauge', defaultW: 4, defaultH: 6, render: () => <IndicatorsWidget /> },
  sentiment: { id: 'sentiment', label: 'Market Sentiment', description: 'Fear & greed composite', icon: 'Compass', defaultW: 4, defaultH: 7, render: () => <SentimentWidget /> },
  sectors: { id: 'sectors', label: 'Sector Performance', description: 'Capitalisation-weighted returns', icon: 'PieChart', defaultW: 6, defaultH: 7, render: () => <SectorsWidget /> },
  heatmap: { id: 'heatmap', label: 'Heat Map', description: 'Sector treemap preview', icon: 'Grid3x3', defaultW: 6, defaultH: 7, render: () => <HeatmapWidget />, href: '/heatmap' },
  news: { id: 'news', label: 'Latest News', description: 'Live headline feed', icon: 'Newspaper', defaultW: 6, defaultH: 8, render: () => <NewsWidget />, href: '/news' },
  watchlist: { id: 'watchlist', label: 'Watchlist', description: 'Your tracked instruments', icon: 'Star', defaultW: 4, defaultH: 8, render: () => <WatchlistWidget />, href: '/watchlists' },
  portfolio: { id: 'portfolio', label: 'Portfolio Summary', description: 'Value, P&L and allocation', icon: 'Briefcase', defaultW: 5, defaultH: 7, render: () => <PortfolioWidget />, href: '/portfolio' },
  earnings: { id: 'earnings', label: 'Upcoming Earnings', description: 'Next reporting dates', icon: 'CalendarClock', defaultW: 6, defaultH: 6, render: () => <EarningsWidget />, href: '/calendar' },
  calendar: { id: 'calendar', label: 'Economic Calendar', description: 'Macro release schedule', icon: 'CalendarDays', defaultW: 6, defaultH: 8, render: () => <CalendarWidget />, href: '/calendar' },
  alerts: { id: 'alerts', label: 'Recent Alerts', description: 'Triggered and active alerts', icon: 'Bell', defaultW: 6, defaultH: 6, render: () => <AlertsWidget />, href: '/alerts' },
  'performance-chart': { id: 'performance-chart', label: 'Performance Chart', description: 'Interactive index chart', icon: 'LineChart', defaultW: 8, defaultH: 8, render: () => <PerformanceChartWidget /> },
};

export const WIDGET_LIST = Object.values(WIDGET_REGISTRY);

export function WidgetIcon({ name, className }: { name: string; className?: string }) {
  const Icon = (Icons[name as IconName] ?? Icons.Square) as React.ComponentType<{ className?: string }>;
  return <Icon className={className} aria-hidden />;
}
