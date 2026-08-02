'use client';

/**
 * Market overview — the cross-asset landing surface.
 *
 * Every number here is computed from the live tape: breadth, sector rotation,
 * sentiment components, movers and the macro indicator board.
 */

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Compass,
  Download,
  Gauge,
  Globe,
  Landmark,
  PieChart,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { CountryCode } from '@/types/market';
import {
  bondYields,
  economicIndicators,
  marketBreadth,
  mostActive,
  sectorPerformance,
  sentimentGauge,
  topGainers,
  topLosers,
  yieldCurveSpread,
} from '@/lib/market/quotes';
import { HEADLINE_INDICES } from '@/lib/market/universe';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { QuoteTable } from '@/components/market/QuoteTable';
import { GaugeArc, RatioBar } from '@/components/charts/Sparkline';
import { ChangePill } from '@/components/market/PriceChange';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { useUiStore } from '@/lib/store/ui';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatNumber, formatPercent, formatPrice } from '@/lib/utils/format';

const REGIONS: { id: string; label: string; country?: CountryCode }[] = [
  { id: 'global', label: 'Global' },
  { id: 'us', label: 'United States', country: 'US' },
  { id: 'in', label: 'India', country: 'IN' },
];

export default function MarketsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-[12px] text-[var(--text-tertiary)]">Loading market overview…</div>}>
      <MarketsContent />
    </Suspense>
  );
}

function MarketsContent() {
  const params = useSearchParams();
  const initialView = params.get('view') ?? 'gainers';
  const toast = useUiStore((s) => s.toast);

  const [region, setRegion] = useState('global');
  const [moversTab, setMoversTab] = useState(initialView);

  const country = REGIONS.find((r) => r.id === region)?.country;

  const breadth = useMemo(() => marketBreadth(country), [country]);
  const sectors = useMemo(() => sectorPerformance(country), [country]);
  const gauge = useMemo(() => sentimentGauge(), []);
  const bonds = useMemo(() => bondYields(), []);
  const indicators = useMemo(() => economicIndicators(), []);
  const curveSpread = useMemo(() => yieldCurveSpread(), []);

  const moverSymbols = useMemo(() => {
    const rows =
      moversTab === 'gainers'
        ? topGainers({ limit: 15, country })
        : moversTab === 'losers'
          ? topLosers({ limit: 15, country })
          : mostActive({ limit: 15, country });
    return rows.map((q) => q.symbol);
  }, [moversTab, country]);

  const indexSymbols = useMemo(
    () => (country === 'IN' ? ['NIFTY', 'SENSEX', 'BANKNIFTY', 'SPX', 'NDX'] : HEADLINE_INDICES),
    [country],
  );

  const indexQuotes = useLiveQuotes(indexSymbols);

  function exportOverview() {
    const csv = toCsv(indexQuotes, [
      { key: 'symbol', label: 'Symbol', value: (q) => q.symbol },
      { key: 'name', label: 'Name', value: (q) => q.name },
      { key: 'price', label: 'Price', value: (q) => q.price },
      { key: 'change', label: 'Change', value: (q) => q.change },
      { key: 'changePercent', label: 'Change %', value: (q) => q.changePercent },
      { key: 'open', label: 'Open', value: (q) => q.open },
      { key: 'previousClose', label: 'Previous Close', value: (q) => q.previousClose },
      { key: 'dayHigh', label: 'Day High', value: (q) => q.dayHigh },
      { key: 'dayLow', label: 'Day Low', value: (q) => q.dayLow },
      { key: 'weekHigh52', label: '52W High', value: (q) => q.weekHigh52 },
      { key: 'weekLow52', label: '52W Low', value: (q) => q.weekLow52 },
      { key: 'volume', label: 'Volume', value: (q) => q.volume },
    ]);
    downloadCsv(exportFilename('market-overview', 'csv'), csv);
    toast({ title: 'Market overview exported', description: 'CSV downloaded.', variant: 'success' });
  }

  return (
    <>
      <PageHeader
        eyebrow="Markets"
        title="Market Overview"
        description="Cross-asset snapshot with breadth, sector rotation, sentiment and macro indicators. All values are computed from the live simulated tape."
        actions={
          <>
            <Tabs
              variant="segmented"
              size="sm"
              layoutId="region-tabs"
              active={region}
              onChange={setRegion}
              items={REGIONS.map((r) => ({ id: r.id, label: r.label }))}
            />
            <Button size="md" variant="secondary" onClick={exportOverview} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export
            </Button>
          </>
        }
      />

      <div className="space-y-3 p-3 sm:p-4">
        {/* Breadth strip */}
        <div className="grid gap-3 lg:grid-cols-4">
          <Panel title="Market Breadth" icon={<Activity className="h-3.5 w-3.5" />} className="lg:col-span-2">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Metric label="Advancers" value={String(breadth.advancers)} tone="up" />
              <Metric label="Decliners" value={String(breadth.decliners)} tone="down" />
              <Metric label="New Highs" value={String(breadth.newHighs)} tone="up" />
              <Metric label="New Lows" value={String(breadth.newLows)} tone="down" />
            </div>
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[10.5px]">
                <span className="text-[var(--text-tertiary)]">Advance / decline ratio</span>
                <span className={cn('num font-semibold', breadth.advanceDeclineRatio >= 1 ? 'text-up' : 'text-down')}>
                  {breadth.advanceDeclineRatio}
                </span>
              </div>
              <RatioBar
                segments={[
                  { value: breadth.advancers, color: 'var(--up)', label: 'Advancers' },
                  { value: breadth.unchanged, color: 'var(--flat)', label: 'Unchanged' },
                  { value: breadth.decliners, color: 'var(--down)', label: 'Decliners' },
                ]}
                height={8}
              />
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
                {breadth.advanceDeclineRatio > 1.5
                  ? 'Participation is broad. Rallies confirmed by wide breadth tend to be more durable than those led by a handful of large-cap names.'
                  : breadth.advanceDeclineRatio < 0.7
                    ? 'Breadth is negative. Declining issues outnumber advancers, indicating selling pressure beyond the headline index level.'
                    : 'Breadth is broadly balanced, consistent with a mixed rather than directional session.'}
              </p>
            </div>
          </Panel>

          <Panel title="Sentiment" icon={<Compass className="h-3.5 w-3.5" />}>
            <div className="flex flex-col items-center">
              <GaugeArc value={gauge.score} label={gauge.label} sublabel="Fear & Greed composite" size={124} />
              <div className="mt-2 grid w-full grid-cols-3 gap-1.5 text-center">
                <MiniStat label="Prev" value={gauge.previousClose} />
                <MiniStat label="1W" value={gauge.weekAgo} />
                <MiniStat label="1M" value={gauge.monthAgo} />
              </div>
            </div>
          </Panel>

          <Panel title="Rates" icon={<Landmark className="h-3.5 w-3.5" />}>
            <div className="mb-2 flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5">
              <span className="label-xs">2s10s Spread</span>
              <span className={cn('num text-[13px] font-semibold', curveSpread >= 0 ? 'text-up' : 'text-down')}>
                {curveSpread >= 0 ? '+' : ''}
                {curveSpread} bps
              </span>
            </div>
            <table className="w-full text-[11.5px]">
              <tbody>
                {bonds.slice(0, 6).map((b) => (
                  <tr key={b.symbol} className="border-b border-[var(--border-subtle)] last:border-0">
                    <td className="py-1">
                      <Link href={`/markets/${b.symbol}`} className="font-semibold hover:text-[var(--accent)]">
                        {b.symbol}
                      </Link>
                    </td>
                    <td className="num py-1 text-right font-semibold">{b.yield.toFixed(3)}%</td>
                    <td className={cn('num py-1 pl-2 text-right text-[10.5px]', b.change >= 0 ? 'text-up' : 'text-down')}>
                      {b.change >= 0 ? '+' : ''}
                      {(b.change * 100).toFixed(1)}bp
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>

        {/* Indices */}
        <Panel
          title="Major Indices"
          subtitle={`${indexSymbols.length} benchmarks · live`}
          icon={<Globe className="h-3.5 w-3.5" />}
          flush
        >
          <QuoteTable
            symbols={indexSymbols}
            columns={['symbol', 'name', 'price', 'change', 'changePercent', 'open', 'dayHigh', 'dayLow', 'weekHigh52', 'weekLow52', 'sparkline']}
          />
        </Panel>

        {/* Movers + sectors */}
        <div className="grid gap-3 xl:grid-cols-3">
          <Panel
            className="xl:col-span-2"
            title="Market Movers"
            icon={
              moversTab === 'gainers' ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : moversTab === 'losers' ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <BarChart3 className="h-3.5 w-3.5" />
              )
            }
            actions={
              <Tabs
                variant="segmented"
                size="sm"
                layoutId="movers-tabs"
                active={moversTab}
                onChange={setMoversTab}
                items={[
                  { id: 'gainers', label: 'Gainers' },
                  { id: 'losers', label: 'Losers' },
                  { id: 'active', label: 'Most Active' },
                ]}
              />
            }
            flush
          >
            <QuoteTable
              symbols={moverSymbols}
              columns={['watch', 'symbol', 'name', 'price', 'change', 'changePercent', 'volume', 'marketCap', 'sparkline']}
              maxHeight="440px"
            />
          </Panel>

          <Panel title="Sector Performance" icon={<PieChart className="h-3.5 w-3.5" />} scroll className="max-h-[520px]">
            {sectors.map((s) => {
              const max = Math.max(...sectors.map((x) => Math.abs(x.changePercent)), 0.1);
              return (
                <div key={s.sector} className="mb-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[var(--text-primary)]">{s.sector}</span>
                    <ChangePill value={s.changePercent} size="xs" />
                  </div>
                  <div className="mt-1 flex h-1.5 items-center">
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
                  <p className="mt-1 text-[10px] text-[var(--text-tertiary)]">
                    {s.advancers} up / {s.decliners} down · cap {formatCompact(s.marketCap, 'USD')}
                  </p>
                  <p className="text-[10px] text-[var(--text-tertiary)]">
                    Leaders:{' '}
                    {s.leaders.map((sym, i) => (
                      <span key={sym}>
                        <Link href={`/markets/${sym}`} className="text-[var(--accent)] hover:underline">
                          {sym}
                        </Link>
                        {i < s.leaders.length - 1 ? ', ' : ''}
                      </span>
                    ))}
                  </p>
                </div>
              );
            })}
          </Panel>
        </div>

        {/* Cross-asset */}
        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title="Cryptocurrency" subtitle="Top digital assets by capitalisation" flush>
            <QuoteTable
              symbols={['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'AVAX', 'DOGE']}
              columns={['symbol', 'price', 'changePercent', 'marketCap']}
              dense
            />
          </Panel>
          <Panel title="Foreign Exchange" subtitle="Majors and crosses" flush>
            <QuoteTable
              symbols={['EURUSD', 'GBPUSD', 'USDJPY', 'USDINR', 'AUDUSD', 'USDCAD', 'USDCHF', 'DXY']}
              columns={['symbol', 'price', 'change', 'changePercent']}
              dense
            />
          </Panel>
          <Panel title="Commodities" subtitle="Metals, energy and agriculture" flush>
            <QuoteTable
              symbols={['XAUUSD', 'XAGUSD', 'WTI', 'BRENT', 'NATGAS', 'COPPER', 'PLATINUM', 'WHEAT']}
              columns={['symbol', 'price', 'changePercent']}
              dense
            />
          </Panel>
        </div>

        {/* Macro indicators */}
        <Panel title="Economic Indicators" icon={<Gauge className="h-3.5 w-3.5" />} flush>
          <div className="grid gap-px bg-[var(--border-subtle)] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {indicators.map((i) => (
              <div key={`${i.country}-${i.name}`} className="bg-[var(--bg-panel)] p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11.5px] font-medium leading-snug text-[var(--text-primary)]">{i.name}</p>
                  <Badge tone="outline" className="shrink-0 px-1 py-0 text-[8.5px]">
                    {i.country}
                  </Badge>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="num text-[16px] font-semibold text-[var(--text-primary)]">
                    {formatNumber(i.value, 2)}
                    {i.unit === '%' ? '%' : ''}
                  </span>
                  <span
                    className={cn(
                      'num text-[11px] font-semibold',
                      i.trend === 'up' ? 'text-up' : i.trend === 'down' ? 'text-down' : 'text-flat',
                    )}
                  >
                    {i.change > 0 ? '+' : ''}
                    {i.change}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-[var(--text-tertiary)]">
                  Previous {i.previous}
                  {i.unit === '%' ? '%' : ''} · updated {i.updated}
                </p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5">
      <p className="label-xs">{label}</p>
      <p className={cn('num mt-0.5 text-[16px] font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : '')}>
        {value}
      </p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] py-1">
      <p className="label-xs">{label}</p>
      <p className="num text-[12px] font-semibold text-[var(--text-primary)]">{value}</p>
    </div>
  );
}
