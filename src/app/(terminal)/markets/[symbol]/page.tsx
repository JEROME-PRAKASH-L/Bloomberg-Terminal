'use client';

/**
 * Asset detail — the deepest surface in the terminal.
 *
 * Tabs cover overview, financials, technicals, ownership, ESG/risk and news.
 * Everything is derived from the same engines the rest of the product uses, so
 * numbers shown here reconcile exactly with the screener, reports and AI.
 */

import { useEffect, useMemo, useState, use } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  Bell,
  Building2,
  CandlestickChart,
  Download,
  ExternalLink,
  FileText,
  GitCompare,
  Globe,
  Leaf,
  LineChart,
  Newspaper,
  Plus,
  ShieldAlert,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import type { ChartType, Timeframe } from '@/types/market';
import { getAsset, COUNTRY_FLAGS, COUNTRY_NAMES } from '@/lib/market/universe';
import { getSeries, performanceOver, TIMEFRAMES } from '@/lib/market/series';
import { technicalSnapshot } from '@/lib/market/indicators';
import { getFundamentals } from '@/lib/market/fundamentals';
import { getNewsForSymbol } from '@/lib/market/news';
import { useLiveQuote, useMounted } from '@/hooks/useMarketData';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Tabs } from '@/components/ui/Tabs';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select } from '@/components/ui/Input';
import { DataTable } from '@/components/ui/DataTable';
import { PriceChart, type IndicatorConfig } from '@/components/charts/PriceChart';
import { AnimatedPrice } from '@/components/market/AnimatedNumber';
import { PriceChange, ChangePill } from '@/components/market/PriceChange';
import { MarketStatusBadge } from '@/components/layout/MarketClocks';
import { DataSourceBadge } from '@/components/market/DataSourceBadge';
import { QuoteTable } from '@/components/market/QuoteTable';
import { RatioBar } from '@/components/charts/Sparkline';
import { NewsRow } from '@/components/layout/NewsPanel';
import { CreateAlertModal } from '@/components/market/CreateAlertModal';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { DISCLAIMER_TEXT } from '@/lib/constants';
import {
  formatCompact,
  formatDate,
  formatMultiple,
  formatNumber,
  formatPercent,
  formatPrice,
  initials,
} from '@/lib/utils/format';

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: 'area', label: 'Area' },
  { id: 'line', label: 'Line' },
  { id: 'candlestick', label: 'Candles' },
  { id: 'bar', label: 'OHLC' },
];

const INDICATOR_TOGGLES: { key: keyof IndicatorConfig; label: string }[] = [
  { key: 'sma20', label: 'SMA 20' },
  { key: 'sma50', label: 'SMA 50' },
  { key: 'sma200', label: 'SMA 200' },
  { key: 'ema12', label: 'EMA 12' },
  { key: 'ema26', label: 'EMA 26' },
  { key: 'bollinger', label: 'Bollinger' },
  { key: 'volume', label: 'Volume' },
  { key: 'rsi', label: 'RSI' },
  { key: 'macd', label: 'MACD' },
  { key: 'supportResistance', label: 'S/R' },
];

export default function AssetDetailPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = use(params);
  const symbol = decodeURIComponent(raw).toUpperCase();
  const asset = getAsset(symbol);

  if (!asset) notFound();

  return <AssetDetail symbol={asset.symbol} />;
}

function AssetDetail({ symbol }: { symbol: string }) {
  const asset = getAsset(symbol)!;
  const quote = useLiveQuote(symbol);
  const mounted = useMounted();
  const toast = useUiStore((s) => s.toast);

  const trackRecent = useWorkspaceStore((s) => s.trackRecent);
  const isWatched = useWorkspaceStore((s) => s.isWatched);
  const toggleWatch = useWorkspaceStore((s) => s.toggleWatch);
  const createAlert = useWorkspaceStore((s) => s.createAlert);
  const setCompare = useWorkspaceStore((s) => s.setCompare);
  useWorkspaceStore((s) => s.watchlists);

  const [timeframe, setTimeframe] = useState<Timeframe>('1Y');
  const [chartType, setChartType] = useState<ChartType>('area');
  const [indicators, setIndicators] = useState<Partial<IndicatorConfig>>({
    sma50: true,
    sma200: true,
    volume: true,
  });
  const [tab, setTab] = useState('overview');
  const [alertOpen, setAlertOpen] = useState(false);

  useEffect(() => {
    trackRecent(symbol);
  }, [symbol, trackRecent]);

  const candles = useMemo(() => getSeries(symbol, timeframe), [symbol, timeframe]);
  const yearCandles = useMemo(() => getSeries(symbol, '1Y'), [symbol]);
  const technical = useMemo(() => technicalSnapshot(yearCandles), [yearCandles]);
  const fundamentals = useMemo(() => getFundamentals(symbol), [symbol]);
  const news = useMemo(() => getNewsForSymbol(symbol, 10), [symbol]);

  const performance = useMemo(
    () =>
      (['1M', '3M', '6M', 'YTD', '1Y', '5Y'] as Timeframe[]).map((tf) => ({
        tf,
        value: performanceOver(symbol, tf),
      })),
    [symbol],
  );

  const rangePosition =
    quote.weekHigh52 > quote.weekLow52
      ? ((quote.price - quote.weekLow52) / (quote.weekHigh52 - quote.weekLow52)) * 100
      : 50;

  const isEquity = asset.type === 'stock' || asset.type === 'etf';
  const peers = asset.peers.filter((p) => getAsset(p));

  function exportSeries() {
    const csv = toCsv(candles, [
      { key: 'date', label: 'Date', value: (c) => new Date(c.t).toISOString() },
      { key: 'open', label: 'Open', value: (c) => c.o },
      { key: 'high', label: 'High', value: (c) => c.h },
      { key: 'low', label: 'Low', value: (c) => c.l },
      { key: 'close', label: 'Close', value: (c) => c.c },
      { key: 'volume', label: 'Volume', value: (c) => c.v },
    ]);
    downloadCsv(exportFilename(`${symbol}-${timeframe}-ohlcv`, 'csv'), csv);
    toast({ title: `${symbol} price history exported`, variant: 'success' });
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <LineChart className="h-3 w-3" /> },
    ...(isEquity
      ? [
          { id: 'financials', label: 'Financials', icon: <BarChart3 className="h-3 w-3" /> },
          { id: 'ownership', label: 'Ownership', icon: <Users className="h-3 w-3" /> },
          { id: 'esg', label: 'ESG & Risk', icon: <Leaf className="h-3 w-3" /> },
        ]
      : [{ id: 'esg', label: 'Risk', icon: <ShieldAlert className="h-3 w-3" /> }]),
    { id: 'technicals', label: 'Technicals', icon: <CandlestickChart className="h-3 w-3" /> },
    { id: 'news', label: 'News', icon: <Newspaper className="h-3 w-3" />, count: news.length },
  ];

  return (
    <>
      <PageHeader
        eyebrow={`${asset.exchange} · ${COUNTRY_NAMES[asset.country]}`}
        title={
          <span className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[var(--border-default)] bg-[var(--bg-panel-2)] text-[11px] font-bold text-[var(--accent)]"
              aria-hidden
            >
              {initials(asset.name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate">{asset.name}</span>
              <span className="flex items-center gap-1.5 text-[11px] font-normal text-[var(--text-tertiary)]">
                {asset.symbol}
                <span aria-hidden>{COUNTRY_FLAGS[asset.country]}</span>
                <Badge tone="outline" className="px-1 py-0 text-[8.5px]">{asset.type}</Badge>
                {mounted && <MarketStatusBadge exchange={asset.exchange} />}
                <DataSourceBadge symbol={asset.symbol} />
              </span>
            </span>
          </span>
        }
        actions={
          <>
            <Button
              size="md"
              variant={isWatched(symbol) ? 'outline' : 'secondary'}
              onClick={() => toggleWatch(symbol)}
              leftIcon={<Star className={cn('h-3.5 w-3.5', isWatched(symbol) && 'fill-current')} />}
            >
              {isWatched(symbol) ? 'Watching' : 'Watch'}
            </Button>
            <Button size="md" variant="secondary" onClick={() => setAlertOpen(true)} leftIcon={<Bell className="h-3.5 w-3.5" />}>
              Alert
            </Button>
            <LinkButton
              href={`/compare?symbols=${symbol}`}
              size="md"
              variant="secondary"
              leftIcon={<GitCompare className="h-3.5 w-3.5" />}
              onClick={() => setCompare([symbol, ...peers.slice(0, 2)])}
            >
              Compare
            </LinkButton>
            <LinkButton
              href={`/reports?type=company_analysis&symbols=${symbol}`}
              size="md"
              variant="primary"
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Report
            </LinkButton>
          </>
        }
      >
        {/* Price strip */}
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <AnimatedPrice value={quote.price} currency={asset.currency} className="text-[28px] font-bold leading-none" />
            <div className="mt-1">
              <PriceChange change={quote.change} changePercent={quote.changePercent} currency={asset.currency} size="md" />
            </div>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-x-5 gap-y-1 sm:grid-cols-4 lg:grid-cols-6">
            <Stat label="Open" value={formatPrice(quote.open, asset.currency)} />
            <Stat label="Prev Close" value={formatPrice(quote.previousClose, asset.currency)} />
            <Stat label="Day High" value={formatPrice(quote.dayHigh, asset.currency)} tone="up" />
            <Stat label="Day Low" value={formatPrice(quote.dayLow, asset.currency)} tone="down" />
            <Stat label="Volume" value={formatCompact(quote.volume)} />
            <Stat label="Avg Volume" value={formatCompact(quote.avgVolume)} />
          </div>
        </div>
      </PageHeader>

      <div className="space-y-3 p-3 sm:p-4">
        {/* Key statistics band */}
        <Panel flush>
          <div className="grid gap-px bg-[var(--border-subtle)] sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
            <KeyStat label="Market Cap" value={quote.marketCap > 0 ? formatCompact(quote.marketCap, asset.currency) : '—'} />
            <KeyStat label="P/E Ratio" value={quote.peRatio ? formatMultiple(quote.peRatio, 1) : 'n/m'} />
            <KeyStat label="EPS" value={asset.eps != null ? formatNumber(asset.eps, 2) : '—'} />
            <KeyStat label="Dividend Yield" value={asset.dividendYield > 0 ? `${asset.dividendYield.toFixed(2)}%` : '—'} />
            <KeyStat label="Beta" value={formatNumber(asset.beta, 2)} />
            <KeyStat label="52W High" value={formatPrice(quote.weekHigh52, asset.currency)} />
            <KeyStat label="52W Low" value={formatPrice(quote.weekLow52, asset.currency)} />
            <KeyStat
              label="Technical Signal"
              value={technical.signal.replace('-', ' ').toUpperCase()}
              tone={technical.signalScore >= 18 ? 'up' : technical.signalScore <= -18 ? 'down' : undefined}
            />
          </div>
        </Panel>

        {/* Chart */}
        <Panel
          title={`${symbol} — Price Chart`}
          subtitle={`${timeframe} · ${candles.length} bars`}
          icon={<CandlestickChart className="h-3.5 w-3.5" />}
          actions={
            <>
              <Tabs
                variant="segmented"
                size="sm"
                layoutId="chart-type"
                active={chartType}
                onChange={(v) => setChartType(v as ChartType)}
                items={CHART_TYPES.map((c) => ({ id: c.id, label: c.label }))}
                className="hidden sm:inline-flex"
              />
              <Button size="icon-sm" variant="ghost" onClick={exportSeries} aria-label="Export price history" title="Export OHLCV as CSV">
                <Download className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </>
          }
          flush
        >
          <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-subtle)] px-2 py-1.5">
            <div className="flex flex-wrap gap-0.5">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors',
                    timeframe === tf
                      ? 'bg-[var(--accent)] text-[#12141a]'
                      : 'text-[var(--text-tertiary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>
            <span className="mx-1 hidden h-3.5 w-px bg-[var(--border-default)] sm:block" />
            <div className="flex flex-wrap gap-0.5">
              {INDICATOR_TOGGLES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setIndicators((prev) => ({ ...prev, [t.key]: !prev[t.key] }))}
                  aria-pressed={Boolean(indicators[t.key])}
                  className={cn(
                    'rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                    indicators[t.key]
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <PriceChart
            candles={candles}
            type={chartType}
            symbol={symbol}
            currency={asset.currency}
            indicators={indicators}
            technical={technical}
            intraday={timeframe === '1D' || timeframe === '5D' || timeframe === '1W'}
            height={400}
          />
        </Panel>

        {/* Performance + 52w range */}
        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title="Trailing Performance" icon={<BarChart3 className="h-3.5 w-3.5" />} className="lg:col-span-2">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {performance.map((p) => (
                <div key={p.tf} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5 text-center">
                  <p className="label-xs">{p.tf}</p>
                  <p className={cn('num mt-0.5 text-[13px] font-semibold', p.value >= 0 ? 'text-up' : 'text-down')}>
                    {formatPercent(p.value)}
                  </p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="52-Week Range">
            <div className="flex items-center justify-between text-[11px]">
              <span className="num text-down">{formatPrice(quote.weekLow52, asset.currency)}</span>
              <span className="num text-up">{formatPrice(quote.weekHigh52, asset.currency)}</span>
            </div>
            <div className="relative mt-2 h-1.5 rounded-full bg-gradient-to-r from-[var(--down)] via-[var(--flat)] to-[var(--up)]">
              <span
                className="absolute top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-full bg-[var(--text-primary)] shadow"
                style={{ left: `${Math.max(0, Math.min(100, rangePosition))}%` }}
                aria-hidden
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
              Trading at <span className="font-semibold text-[var(--text-primary)]">{rangePosition.toFixed(0)}%</span> of
              the annual range.{' '}
              {rangePosition > 85
                ? 'Near the top of the range — momentum is strong but the risk/reward is less favourable than it was.'
                : rangePosition < 15
                  ? 'Near the bottom of the range — cheap on a technical basis, though this often reflects a genuine deterioration.'
                  : 'Mid-range, with room in both directions before the annual extremes come into play.'}
            </p>
          </Panel>
        </div>

        {/* Tabs */}
        <Panel flush>
          <Tabs items={tabs} active={tab} onChange={setTab} layoutId="asset-tabs" className="px-2" />

          <div className="p-3">
            {tab === 'overview' && <OverviewTab symbol={symbol} />}
            {tab === 'financials' && <FinancialsTab symbol={symbol} />}
            {tab === 'technicals' && <TechnicalsTab symbol={symbol} />}
            {tab === 'ownership' && <OwnershipTab symbol={symbol} />}
            {tab === 'esg' && <EsgRiskTab symbol={symbol} />}
            {tab === 'news' && (
              <div className="grid gap-2 md:grid-cols-2">
                {news.length ? (
                  news.map((a) => (
                    <div key={a.id} className="rounded border border-[var(--border-subtle)]">
                      <NewsRow article={a} saved={false} onToggleSave={() => undefined} mounted={mounted} />
                    </div>
                  ))
                ) : (
                  <p className="text-[12px] text-[var(--text-tertiary)]">No recent coverage for this instrument.</p>
                )}
              </div>
            )}
          </div>
        </Panel>

        {/* Peers */}
        {peers.length > 0 && (
          <Panel
            title="Similar Companies"
            subtitle="Peers by sector and business model"
            icon={<Building2 className="h-3.5 w-3.5" />}
            actions={
              <LinkButton href={`/compare?symbols=${[symbol, ...peers.slice(0, 3)].join(',')}`} size="xs" variant="ghost">
                Compare all
              </LinkButton>
            }
            flush
          >
            <QuoteTable
              symbols={peers}
              columns={['symbol', 'name', 'price', 'changePercent', 'marketCap', 'peRatio', 'dividendYield', 'sparkline']}
              dense
            />
          </Panel>
        )}

        <p className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
          {DISCLAIMER_TEXT}
        </p>
      </div>

      <CreateAlertModal
        open={alertOpen}
        onClose={() => setAlertOpen(false)}
        symbol={symbol}
        price={quote.price}
        currency={asset.currency}
        onCreate={(input) => {
          createAlert(input);
          toast({ title: 'Alert created', description: `Monitoring ${symbol}.`, variant: 'success', action: { label: 'Manage alerts', href: '/alerts' } });
        }}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    Tabs                                     */
/* -------------------------------------------------------------------------- */

function OverviewTab({ symbol }: { symbol: string }) {
  const asset = getAsset(symbol)!;
  const f = useMemo(() => getFundamentals(symbol), [symbol]);
  const quote = useLiveQuote(symbol);
  const isEquity = asset.type === 'stock' || asset.type === 'etf';

  const ratingTotal =
    f.analystRating.strongBuy + f.analystRating.buy + f.analystRating.hold + f.analystRating.sell + f.analystRating.strongSell;

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <div className="space-y-3 lg:col-span-2">
        <section>
          <h3 className="label-xs mb-1.5">Business Description</h3>
          <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">{asset.description}</p>
        </section>

        <section>
          <h3 className="label-xs mb-1.5">Company Profile</h3>
          <div className="grid gap-px overflow-hidden rounded border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-2 lg:grid-cols-3">
            <ProfileRow label="Exchange" value={asset.exchange} />
            <ProfileRow label="Country" value={`${COUNTRY_FLAGS[asset.country]} ${COUNTRY_NAMES[asset.country]}`} />
            <ProfileRow label="Currency" value={asset.currency} />
            <ProfileRow label="Sector" value={asset.sector} />
            <ProfileRow label="Industry" value={asset.industry} />
            {asset.employees && <ProfileRow label="Employees" value={asset.employees.toLocaleString('en-US')} />}
            {asset.ceo && <ProfileRow label="Chief Executive" value={asset.ceo} />}
            {asset.founded && <ProfileRow label="Founded" value={String(asset.founded)} />}
            {asset.headquarters && <ProfileRow label="Headquarters" value={asset.headquarters} />}
            {asset.website && (
              <ProfileRow
                label="Website"
                value={
                  <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                    {asset.website}
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden />
                  </span>
                }
              />
            )}
            <ProfileRow label="Shares Outstanding" value={asset.sharesOutstanding ? formatCompact(asset.sharesOutstanding) : '—'} />
            <ProfileRow label="Tags" value={asset.tags.join(', ') || '—'} />
          </div>
        </section>

        {isEquity && f.management.length > 0 && (
          <section>
            <h3 className="label-xs mb-1.5">Management</h3>
            <div className="space-y-1.5">
              {f.management.map((m) => (
                <div key={m.role} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">{m.name}</p>
                    <Badge tone="outline" className="shrink-0">{m.role}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-tertiary)]">{m.bio}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="space-y-3">
        {isEquity && (
          <section>
            <h3 className="label-xs mb-1.5">Analyst Ratings</h3>
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-bold text-[var(--accent)]">{f.analystRating.consensus}</span>
                <span className="text-[10.5px] text-[var(--text-tertiary)]">{f.analystRating.analystCount} analysts</span>
              </div>
              <div className="mt-2">
                <RatioBar
                  height={8}
                  segments={[
                    { value: f.analystRating.strongBuy, color: 'var(--up)', label: 'Strong Buy' },
                    { value: f.analystRating.buy, color: 'color-mix(in srgb, var(--up) 60%, var(--bg-panel))', label: 'Buy' },
                    { value: f.analystRating.hold, color: 'var(--flat)', label: 'Hold' },
                    { value: f.analystRating.sell, color: 'color-mix(in srgb, var(--down) 60%, var(--bg-panel))', label: 'Sell' },
                    { value: f.analystRating.strongSell, color: 'var(--down)', label: 'Strong Sell' },
                  ]}
                />
              </div>
              <ul className="mt-2 space-y-0.5 text-[10.5px]">
                {[
                  ['Strong Buy', f.analystRating.strongBuy],
                  ['Buy', f.analystRating.buy],
                  ['Hold', f.analystRating.hold],
                  ['Sell', f.analystRating.sell],
                  ['Strong Sell', f.analystRating.strongSell],
                ].map(([label, count]) => (
                  <li key={label as string} className="flex justify-between">
                    <span className="text-[var(--text-tertiary)]">{label}</span>
                    <span className="num text-[var(--text-secondary)]">
                      {count} ({ratingTotal ? (((count as number) / ratingTotal) * 100).toFixed(0) : 0}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {isEquity && (
          <section>
            <h3 className="label-xs mb-1.5">Price Targets</h3>
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] text-[var(--text-tertiary)]">Mean target</span>
                <span className="num text-[16px] font-bold text-[var(--text-primary)]">
                  {formatPrice(f.analystRating.targetMean, asset.currency)}
                </span>
              </div>
              <p
                className={cn(
                  'num mt-0.5 text-right text-[12px] font-semibold',
                  f.analystRating.targetMean >= quote.price ? 'text-up' : 'text-down',
                )}
              >
                {formatPercent(((f.analystRating.targetMean - quote.price) / quote.price) * 100)} implied
              </p>
              <div className="relative mt-3 h-1.5 rounded-full bg-[var(--bg-elevated)]">
                <span
                  className="absolute inset-y-0 rounded-full bg-[var(--accent)]/40"
                  style={{ left: '0%', right: '0%' }}
                />
                <span
                  className="absolute top-1/2 h-3 w-1 -translate-y-1/2 rounded-full bg-[var(--text-primary)]"
                  style={{
                    left: `${Math.max(0, Math.min(100, ((quote.price - f.analystRating.targetLow) / Math.max(0.01, f.analystRating.targetHigh - f.analystRating.targetLow)) * 100))}%`,
                  }}
                  aria-hidden
                />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-[var(--text-tertiary)]">
                <span className="num">Low {formatPrice(f.analystRating.targetLow, asset.currency)}</span>
                <span className="num">High {formatPrice(f.analystRating.targetHigh, asset.currency)}</span>
              </div>
            </div>
          </section>
        )}

        <section>
          <h3 className="label-xs mb-1.5">Ask FinSphere AI</h3>
          <Link
            href="/assistant"
            className="flex items-start gap-2 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] p-2.5 transition-colors hover:brightness-110"
          >
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
            <span className="text-[11.5px] leading-snug text-[var(--text-secondary)]">
              Ask the assistant to explain {symbol}&apos;s performance, compare it against peers, or assess
              how it would affect your portfolio&apos;s risk profile.
            </span>
          </Link>
        </section>
      </div>
    </div>
  );
}

function FinancialsTab({ symbol }: { symbol: string }) {
  const asset = getAsset(symbol)!;
  const f = useMemo(() => getFundamentals(symbol), [symbol]);
  const toast = useUiStore((s) => s.toast);
  const [statement, setStatement] = useState('income');

  const k = f.keyStats;

  function exportStatements() {
    const rows = f.income.map((r, i) => ({
      period: r.period,
      revenue: r.revenue,
      grossProfit: r.grossProfit,
      operatingIncome: r.operatingIncome,
      netIncome: r.netIncome,
      ebitda: r.ebitda,
      eps: r.eps,
      totalAssets: f.balanceSheet[i]?.totalAssets ?? '',
      totalLiabilities: f.balanceSheet[i]?.totalLiabilities ?? '',
      totalEquity: f.balanceSheet[i]?.totalEquity ?? '',
      operatingCashFlow: f.cashFlow[i]?.operatingCashFlow ?? '',
      freeCashFlow: f.cashFlow[i]?.freeCashFlow ?? '',
    }));
    const csv = toCsv(rows, Object.keys(rows[0] ?? {}).map((key) => ({
      key,
      label: key,
      value: (r: Record<string, unknown>) => r[key] as string,
    })));
    downloadCsv(exportFilename(`${symbol}-financials`, 'csv'), csv);
    toast({ title: 'Financial statements exported', variant: 'success' });
  }

  return (
    <div className="space-y-3">
      <section>
        <h3 className="label-xs mb-1.5">Key Statistics</h3>
        <div className="grid gap-px overflow-hidden rounded border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          <KeyStat label="Market Cap" value={formatCompact(k.marketCap, asset.currency)} />
          <KeyStat label="Enterprise Value" value={formatCompact(k.enterpriseValue, asset.currency)} />
          <KeyStat label="Trailing P/E" value={k.trailingPE ? formatMultiple(k.trailingPE, 1) : 'n/m'} />
          <KeyStat label="Forward P/E" value={k.forwardPE ? formatMultiple(k.forwardPE, 1) : 'n/m'} />
          <KeyStat label="PEG Ratio" value={k.pegRatio ? formatNumber(k.pegRatio, 2) : 'n/m'} />
          <KeyStat label="Price / Sales" value={k.priceToSales ? formatMultiple(k.priceToSales, 2) : 'n/m'} />
          <KeyStat label="Price / Book" value={k.priceToBook ? formatMultiple(k.priceToBook, 2) : 'n/m'} />
          <KeyStat label="EV / EBITDA" value={k.evToEbitda ? formatMultiple(k.evToEbitda, 2) : 'n/m'} />
          <KeyStat label="Profit Margin" value={`${k.profitMargin.toFixed(2)}%`} tone={k.profitMargin > 0 ? 'up' : 'down'} />
          <KeyStat label="Operating Margin" value={`${k.operatingMargin.toFixed(2)}%`} />
          <KeyStat label="Return on Equity" value={`${k.returnOnEquity.toFixed(2)}%`} tone={k.returnOnEquity > 15 ? 'up' : undefined} />
          <KeyStat label="Return on Assets" value={`${k.returnOnAssets.toFixed(2)}%`} />
          <KeyStat label="Revenue Growth" value={formatPercent(k.revenueGrowth)} tone={k.revenueGrowth >= 0 ? 'up' : 'down'} />
          <KeyStat label="Earnings Growth" value={formatPercent(k.earningsGrowth)} tone={k.earningsGrowth >= 0 ? 'up' : 'down'} />
          <KeyStat label="Debt / Equity" value={formatNumber(k.debtToEquity, 2)} tone={k.debtToEquity > 2 ? 'down' : undefined} />
          <KeyStat label="Current Ratio" value={formatNumber(k.currentRatio, 2)} />
          <KeyStat label="Quick Ratio" value={formatNumber(k.quickRatio, 2)} />
          <KeyStat label="FCF Yield" value={`${k.freeCashFlowYield.toFixed(2)}%`} />
          <KeyStat label="Payout Ratio" value={`${k.payoutRatio.toFixed(1)}%`} />
          <KeyStat label="Book Value / Share" value={formatNumber(k.bookValuePerShare, 2)} />
          <KeyStat label="Float" value={formatCompact(k.floatShares)} />
          <KeyStat label="Short % Float" value={`${k.shortPercentFloat.toFixed(2)}%`} />
        </div>
      </section>

      <section>
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="label-xs">Financial Statements</h3>
          <div className="flex items-center gap-2">
            <Tabs
              variant="segmented"
              size="sm"
              layoutId="statement-tabs"
              active={statement}
              onChange={setStatement}
              items={[
                { id: 'income', label: 'Income' },
                { id: 'balance', label: 'Balance Sheet' },
                { id: 'cashflow', label: 'Cash Flow' },
              ]}
            />
            <Button size="xs" variant="ghost" onClick={exportStatements} leftIcon={<Download className="h-2.5 w-2.5" />}>
              CSV
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded border border-[var(--border-subtle)]">
          {statement === 'income' && (
            <DataTable
              data={f.income}
              rowKey={(r) => r.period}
              columns={[
                { key: 'period', header: 'Period', accessor: (r) => r.period },
                { key: 'revenue', header: 'Revenue', align: 'right', accessor: (r) => r.revenue, cell: (r) => <span className="num">{formatCompact(r.revenue, asset.currency)}</span> },
                { key: 'gross', header: 'Gross Profit', align: 'right', accessor: (r) => r.grossProfit, cell: (r) => <span className="num">{formatCompact(r.grossProfit, asset.currency)}</span> },
                { key: 'op', header: 'Operating Income', align: 'right', accessor: (r) => r.operatingIncome, cell: (r) => <span className="num">{formatCompact(r.operatingIncome, asset.currency)}</span> },
                { key: 'ebitda', header: 'EBITDA', align: 'right', accessor: (r) => r.ebitda, cell: (r) => <span className="num">{formatCompact(r.ebitda, asset.currency)}</span>, hideBelow: 'md' },
                { key: 'net', header: 'Net Income', align: 'right', accessor: (r) => r.netIncome, cell: (r) => <span className="num font-semibold">{formatCompact(r.netIncome, asset.currency)}</span> },
                { key: 'eps', header: 'EPS', align: 'right', accessor: (r) => r.eps, cell: (r) => <span className="num">{formatNumber(r.eps, 2)}</span> },
              ]}
            />
          )}
          {statement === 'balance' && (
            <DataTable
              data={f.balanceSheet}
              rowKey={(r) => r.period}
              columns={[
                { key: 'period', header: 'Period', accessor: (r) => r.period },
                { key: 'assets', header: 'Total Assets', align: 'right', accessor: (r) => r.totalAssets, cell: (r) => <span className="num">{formatCompact(r.totalAssets, asset.currency)}</span> },
                { key: 'liab', header: 'Total Liabilities', align: 'right', accessor: (r) => r.totalLiabilities, cell: (r) => <span className="num">{formatCompact(r.totalLiabilities, asset.currency)}</span> },
                { key: 'equity', header: 'Equity', align: 'right', accessor: (r) => r.totalEquity, cell: (r) => <span className="num font-semibold">{formatCompact(r.totalEquity, asset.currency)}</span> },
                { key: 'cash', header: 'Cash', align: 'right', accessor: (r) => r.cashAndEquivalents, cell: (r) => <span className="num">{formatCompact(r.cashAndEquivalents, asset.currency)}</span>, hideBelow: 'md' },
                { key: 'std', header: 'ST Debt', align: 'right', accessor: (r) => r.shortTermDebt, cell: (r) => <span className="num">{formatCompact(r.shortTermDebt, asset.currency)}</span>, hideBelow: 'lg' },
                { key: 'ltd', header: 'LT Debt', align: 'right', accessor: (r) => r.longTermDebt, cell: (r) => <span className="num">{formatCompact(r.longTermDebt, asset.currency)}</span>, hideBelow: 'md' },
                { key: 'inv', header: 'Inventory', align: 'right', accessor: (r) => r.inventory, cell: (r) => <span className="num">{formatCompact(r.inventory, asset.currency)}</span>, hideBelow: 'xl' },
              ]}
            />
          )}
          {statement === 'cashflow' && (
            <DataTable
              data={f.cashFlow}
              rowKey={(r) => r.period}
              columns={[
                { key: 'period', header: 'Period', accessor: (r) => r.period },
                { key: 'ocf', header: 'Operating CF', align: 'right', accessor: (r) => r.operatingCashFlow, cell: (r) => <span className="num text-up">{formatCompact(r.operatingCashFlow, asset.currency)}</span> },
                { key: 'icf', header: 'Investing CF', align: 'right', accessor: (r) => r.investingCashFlow, cell: (r) => <span className="num text-down">{formatCompact(r.investingCashFlow, asset.currency)}</span> },
                { key: 'fcf2', header: 'Financing CF', align: 'right', accessor: (r) => r.financingCashFlow, cell: (r) => <span className="num">{formatCompact(r.financingCashFlow, asset.currency)}</span>, hideBelow: 'md' },
                { key: 'capex', header: 'Capex', align: 'right', accessor: (r) => r.capex, cell: (r) => <span className="num">{formatCompact(r.capex, asset.currency)}</span>, hideBelow: 'md' },
                { key: 'fcf', header: 'Free Cash Flow', align: 'right', accessor: (r) => r.freeCashFlow, cell: (r) => <span className="num font-semibold">{formatCompact(r.freeCashFlow, asset.currency)}</span> },
                { key: 'div', header: 'Dividends Paid', align: 'right', accessor: (r) => r.dividendsPaid, cell: (r) => <span className="num">{formatCompact(r.dividendsPaid, asset.currency)}</span>, hideBelow: 'lg' },
              ]}
            />
          )}
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section>
          <h3 className="label-xs mb-1.5">Earnings History</h3>
          <div className="overflow-hidden rounded border border-[var(--border-subtle)]">
            <DataTable
              data={f.earnings}
              rowKey={(r) => `${r.period}-${r.reportDate}`}
              dense
              columns={[
                { key: 'period', header: 'Period', accessor: (r) => r.period },
                { key: 'date', header: 'Report Date', accessor: (r) => r.reportDate, cell: (r) => formatDate(r.reportDate), hideBelow: 'sm' },
                { key: 'est', header: 'EPS Est.', align: 'right', accessor: (r) => r.epsEstimate, cell: (r) => <span className="num">{r.epsEstimate.toFixed(2)}</span> },
                { key: 'act', header: 'EPS Actual', align: 'right', accessor: (r) => r.epsActual ?? 0, cell: (r) => <span className="num font-semibold">{r.epsActual != null ? r.epsActual.toFixed(2) : '—'}</span> },
                {
                  key: 'surprise',
                  header: 'Surprise',
                  align: 'right',
                  accessor: (r) => r.surprisePercent ?? 0,
                  cell: (r) => (r.surprisePercent != null ? <ChangePill value={r.surprisePercent} size="xs" /> : <span className="text-[var(--text-tertiary)]">Upcoming</span>),
                },
              ]}
            />
          </div>
        </section>

        <section>
          <h3 className="label-xs mb-1.5">Dividend History</h3>
          <div className="overflow-hidden rounded border border-[var(--border-subtle)]">
            {f.dividends.length ? (
              <DataTable
                data={f.dividends.slice(0, 12)}
                rowKey={(r) => r.exDate}
                dense
                columns={[
                  { key: 'ex', header: 'Ex-Date', accessor: (r) => r.exDate, cell: (r) => formatDate(r.exDate) },
                  { key: 'pay', header: 'Pay Date', accessor: (r) => r.payDate, cell: (r) => formatDate(r.payDate), hideBelow: 'sm' },
                  { key: 'amt', header: 'Amount', align: 'right', accessor: (r) => r.amount, cell: (r) => <span className="num">{formatPrice(r.amount, asset.currency)}</span> },
                  { key: 'yld', header: 'Yield', align: 'right', accessor: (r) => r.yieldPercent, cell: (r) => <span className="num">{r.yieldPercent.toFixed(2)}%</span> },
                ]}
              />
            ) : (
              <p className="p-4 text-center text-[12px] text-[var(--text-tertiary)]">
                This instrument does not currently pay a dividend.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function TechnicalsTab({ symbol }: { symbol: string }) {
  const asset = getAsset(symbol)!;
  const quote = useLiveQuote(symbol);
  const t = useMemo(() => technicalSnapshot(getSeries(symbol, '1Y')), [symbol]);

  const rows: { name: string; value: string; reading: string; tone: 'up' | 'down' | 'flat' }[] = [
    { name: 'RSI (14)', value: t.rsi14.toFixed(1), reading: t.rsi14 > 70 ? 'Overbought' : t.rsi14 < 30 ? 'Oversold' : 'Neutral', tone: t.rsi14 > 70 ? 'down' : t.rsi14 < 30 ? 'up' : 'flat' },
    { name: 'MACD', value: t.macd.toFixed(3), reading: t.macd > t.macdSignal ? 'Bullish crossover' : 'Bearish crossover', tone: t.macd > t.macdSignal ? 'up' : 'down' },
    { name: 'MACD Signal', value: t.macdSignal.toFixed(3), reading: t.macdHistogram > 0 ? 'Positive histogram' : 'Negative histogram', tone: t.macdHistogram > 0 ? 'up' : 'down' },
    { name: 'SMA (20)', value: formatPrice(t.sma20, asset.currency), reading: quote.price > t.sma20 ? 'Price above' : 'Price below', tone: quote.price > t.sma20 ? 'up' : 'down' },
    { name: 'SMA (50)', value: formatPrice(t.sma50, asset.currency), reading: quote.price > t.sma50 ? 'Price above' : 'Price below', tone: quote.price > t.sma50 ? 'up' : 'down' },
    { name: 'SMA (200)', value: formatPrice(t.sma200, asset.currency), reading: quote.price > t.sma200 ? 'Price above' : 'Price below', tone: quote.price > t.sma200 ? 'up' : 'down' },
    { name: 'EMA (12)', value: formatPrice(t.ema12, asset.currency), reading: quote.price > t.ema12 ? 'Price above' : 'Price below', tone: quote.price > t.ema12 ? 'up' : 'down' },
    { name: 'EMA (26)', value: formatPrice(t.ema26, asset.currency), reading: quote.price > t.ema26 ? 'Price above' : 'Price below', tone: quote.price > t.ema26 ? 'up' : 'down' },
    { name: 'Bollinger Upper', value: formatPrice(t.bollingerUpper, asset.currency), reading: '2 standard deviations', tone: 'flat' },
    { name: 'Bollinger Lower', value: formatPrice(t.bollingerLower, asset.currency), reading: '2 standard deviations', tone: 'flat' },
    { name: 'ATR (14)', value: t.atr14.toFixed(3), reading: 'Average true range', tone: 'flat' },
    { name: 'Golden/Death Cross', value: t.sma50 > t.sma200 ? 'Golden' : 'Death', reading: t.sma50 > t.sma200 ? '50-day above 200-day' : '50-day below 200-day', tone: t.sma50 > t.sma200 ? 'up' : 'down' },
  ];

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <h3 className="label-xs mb-1.5">Indicator Panel</h3>
        <div className="overflow-hidden rounded border border-[var(--border-subtle)]">
          <DataTable
            data={rows}
            rowKey={(r) => r.name}
            dense
            columns={[
              { key: 'name', header: 'Indicator', accessor: (r) => r.name, cell: (r) => <span className="font-medium text-[var(--text-primary)]">{r.name}</span> },
              { key: 'value', header: 'Value', align: 'right', accessor: (r) => r.value, cell: (r) => <span className="num">{r.value}</span> },
              {
                key: 'reading',
                header: 'Reading',
                accessor: (r) => r.reading,
                cell: (r) => (
                  <span className={cn(r.tone === 'up' ? 'text-up' : r.tone === 'down' ? 'text-down' : 'text-[var(--text-tertiary)]')}>
                    {r.reading}
                  </span>
                ),
              },
            ]}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3 text-center">
          <p className="label-xs">Aggregate Technical Signal</p>
          <p
            className={cn(
              'mt-1 text-[20px] font-bold uppercase',
              t.signalScore >= 18 ? 'text-up' : t.signalScore <= -18 ? 'text-down' : 'text-flat',
            )}
          >
            {t.signal.replace('-', ' ')}
          </p>
          <div className="relative mt-2 h-1.5 rounded-full bg-gradient-to-r from-[var(--down)] via-[var(--flat)] to-[var(--up)]">
            <span
              className="absolute top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-full bg-[var(--text-primary)] shadow"
              style={{ left: `${((t.signalScore + 100) / 200) * 100}%` }}
              aria-hidden
            />
          </div>
          <p className="mt-1.5 text-[10.5px] text-[var(--text-tertiary)]">
            Score {t.signalScore} of ±100, derived from trend structure, momentum and mean reversion.
          </p>
        </div>

        <div>
          <h3 className="label-xs mb-1.5">Support Levels</h3>
          {t.support.length ? (
            t.support.map((s) => (
              <div key={s} className="mb-1 flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--up-soft)] px-2 py-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Support</span>
                <span className="num text-[12px] font-semibold text-up">{formatPrice(s, asset.currency)}</span>
              </div>
            ))
          ) : (
            <p className="text-[11px] text-[var(--text-tertiary)]">No clearly-defined support in the sample window.</p>
          )}
        </div>

        <div>
          <h3 className="label-xs mb-1.5">Resistance Levels</h3>
          {t.resistance.length ? (
            t.resistance.map((s) => (
              <div key={s} className="mb-1 flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--down-soft)] px-2 py-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Resistance</span>
                <span className="num text-[12px] font-semibold text-down">{formatPrice(s, asset.currency)}</span>
              </div>
            ))
          ) : (
            <p className="text-[11px] text-[var(--text-tertiary)]">No clearly-defined resistance in the sample window.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function OwnershipTab({ symbol }: { symbol: string }) {
  const asset = getAsset(symbol)!;
  const f = useMemo(() => getFundamentals(symbol), [symbol]);
  const totalInstitutional = f.institutionalOwnership.reduce((s, o) => s + o.percentOutstanding, 0);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section>
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="label-xs">Institutional Ownership</h3>
          <span className="text-[10.5px] text-[var(--text-tertiary)]">
            {totalInstitutional.toFixed(1)}% of shares outstanding
          </span>
        </div>
        <div className="overflow-hidden rounded border border-[var(--border-subtle)]">
          <DataTable
            data={f.institutionalOwnership}
            rowKey={(r) => r.holder}
            dense
            columns={[
              { key: 'holder', header: 'Holder', accessor: (r) => r.holder, cell: (r) => <span className="block max-w-[190px] truncate font-medium text-[var(--text-primary)]">{r.holder}</span> },
              { key: 'shares', header: 'Shares', align: 'right', accessor: (r) => r.shares, cell: (r) => <span className="num">{formatCompact(r.shares)}</span> },
              { key: 'pct', header: '% Out', align: 'right', accessor: (r) => r.percentOutstanding, cell: (r) => <span className="num">{r.percentOutstanding.toFixed(2)}%</span> },
              { key: 'chg', header: 'Change', align: 'right', accessor: (r) => r.changePercent, cell: (r) => <ChangePill value={r.changePercent} size="xs" /> },
              { key: 'date', header: 'Reported', accessor: (r) => r.reportDate, cell: (r) => formatDate(r.reportDate), hideBelow: 'lg' },
            ]}
          />
        </div>
      </section>

      <section>
        <h3 className="label-xs mb-1.5">Insider Transactions</h3>
        <div className="overflow-hidden rounded border border-[var(--border-subtle)]">
          <DataTable
            data={f.insiderTransactions}
            rowKey={(r) => `${r.name}-${r.date}`}
            dense
            columns={[
              {
                key: 'name',
                header: 'Insider',
                accessor: (r) => r.name,
                cell: (r) => (
                  <span className="block">
                    <span className="block truncate font-medium text-[var(--text-primary)]">{r.name}</span>
                    <span className="block truncate text-[10px] text-[var(--text-tertiary)]">{r.role}</span>
                  </span>
                ),
              },
              {
                key: 'type',
                header: 'Type',
                accessor: (r) => r.type,
                cell: (r) => <Badge tone={r.type === 'Buy' ? 'up' : 'down'}>{r.type}</Badge>,
              },
              { key: 'shares', header: 'Shares', align: 'right', accessor: (r) => r.shares, cell: (r) => <span className="num">{formatCompact(r.shares)}</span> },
              { key: 'value', header: 'Value', align: 'right', accessor: (r) => r.value, cell: (r) => <span className="num">{formatCompact(r.value, asset.currency)}</span> },
              { key: 'date', header: 'Date', accessor: (r) => r.date, cell: (r) => formatDate(r.date), hideBelow: 'md' },
            ]}
          />
        </div>
      </section>
    </div>
  );
}

function EsgRiskTab({ symbol }: { symbol: string }) {
  const asset = getAsset(symbol)!;
  const f = useMemo(() => getFundamentals(symbol), [symbol]);
  const isEquity = asset.type === 'stock' || asset.type === 'etf';

  const riskFactors = [
    { label: 'Volatility Risk', value: f.risk.volatilityRisk },
    { label: 'Liquidity Risk', value: f.risk.liquidityRisk },
    { label: 'Valuation Risk', value: f.risk.valuationRisk },
    { label: 'Leverage Risk', value: f.risk.leverageRisk },
    { label: 'Concentration Risk', value: f.risk.concentrationRisk },
  ];

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section>
        <h3 className="label-xs mb-1.5">Risk Analysis</h3>
        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-[var(--text-secondary)]">Composite risk score</span>
            <span className={cn('num text-[22px] font-bold', f.risk.overall > 60 ? 'text-down' : f.risk.overall > 40 ? 'text-[var(--accent)]' : 'text-up')}>
              {f.risk.overall}
              <span className="text-[12px] text-[var(--text-tertiary)]">/100</span>
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {riskFactors.map((r) => (
              <div key={r.label}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-tertiary)]">{r.label}</span>
                  <span className="num font-semibold text-[var(--text-primary)]">{r.value}</span>
                </div>
                <div className="mt-0.5 h-1 rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${r.value}%`,
                      background: r.value > 66 ? 'var(--down)' : r.value > 40 ? 'var(--accent)' : 'var(--up)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <MiniMetric label="Max Drawdown" value={`${f.risk.maxDrawdown.toFixed(1)}%`} tone="down" />
            <MiniMetric label="Sharpe Ratio" value={f.risk.sharpeRatio.toFixed(2)} tone={f.risk.sharpeRatio > 1 ? 'up' : undefined} />
            <MiniMetric label="Sortino Ratio" value={f.risk.sortinoRatio.toFixed(2)} />
            <MiniMetric label="1-Day VaR (95%)" value={`${f.risk.var95.toFixed(2)}%`} tone="down" />
          </div>

          <ul className="mt-3 space-y-1.5">
            {f.risk.notes.map((note, i) => (
              <li key={i} className="flex gap-1.5 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-[var(--accent)]" aria-hidden />
                {note}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {isEquity && (
        <section>
          <h3 className="label-xs mb-1.5">ESG Assessment</h3>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[var(--text-secondary)]">Total ESG score</span>
              <span className={cn('num text-[22px] font-bold', f.esg.total >= 70 ? 'text-up' : f.esg.total >= 45 ? 'text-[var(--accent)]' : 'text-down')}>
                {f.esg.total}
                <span className="text-[12px] text-[var(--text-tertiary)]">/100</span>
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {[
                { label: 'Environment', value: f.esg.environment },
                { label: 'Social', value: f.esg.social },
                { label: 'Governance', value: f.esg.governance },
              ].map((r) => (
                <div key={r.label}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-tertiary)]">{r.label}</span>
                    <span className="num font-semibold text-[var(--text-primary)]">{r.value}</span>
                  </div>
                  <div className="mt-0.5 h-1 rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full bg-[var(--up)] transition-all duration-500"
                      style={{ width: `${r.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <MiniMetric label="Controversy Level" value={`${f.esg.controversyLevel}/5`} tone={f.esg.controversyLevel > 2 ? 'down' : 'up'} />
              <MiniMetric label="Peer Rank" value={`${f.esg.peerRank} of ${f.esg.peerCount}`} />
            </div>

            <p className="mt-3 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
              ESG scores reflect environmental impact, social responsibility and governance quality relative to
              sector peers. Methodologies differ substantially between rating providers, so absolute scores are
              less informative than relative peer positioning.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Fragments                                  */
/* -------------------------------------------------------------------------- */

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div>
      <p className="label-xs">{label}</p>
      <p className={cn('num text-[12.5px] font-medium', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
    </div>
  );
}

function KeyStat({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="bg-[var(--bg-panel)] px-2.5 py-2">
      <p className="label-xs truncate">{label}</p>
      <p className={cn('num mt-0.5 truncate text-[13px] font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
    </div>
  );
}

function ProfileRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-[var(--bg-panel)] px-2.5 py-2">
      <p className="label-xs">{label}</p>
      <p className="mt-0.5 text-[12px] text-[var(--text-primary)]">{value}</p>
    </div>
  );
}

function MiniMetric({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1.5">
      <p className="label-xs">{label}</p>
      <p className={cn('num mt-0.5 text-[12.5px] font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
    </div>
  );
}
