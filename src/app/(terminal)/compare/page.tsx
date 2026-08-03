'use client';

/**
 * Asset comparison — up to four instruments side by side across price,
 * fundamentals, technicals and risk, rendered as tables, bar charts, a
 * normalised performance line and a radar profile.
 */

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Download, FileText, GitCompare, Plus, Search, X } from 'lucide-react';
import type { Timeframe } from '@/types/market';
import { getAsset, COUNTRY_FLAGS } from '@/lib/market/universe';
import { getSeries, performanceOver } from '@/lib/market/series';
import { technicalSnapshot } from '@/lib/market/indicators';
import { getFundamentals } from '@/lib/market/fundamentals';
import { search as runSearch } from '@/lib/market/search';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useDebounced, useLiveQuotes } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button, LinkButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  CHART_COLORS,
  ComparisonBarChart,
  ComparisonRadar,
  NormalisedLineChart,
} from '@/components/portfolio/PortfolioCharts';
import { ChangePill } from '@/components/market/PriceChange';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatMultiple, formatNumber, formatPercent, formatPrice } from '@/lib/utils/format';

const TIMEFRAMES: Timeframe[] = ['1M', '3M', '6M', 'YTD', '1Y', '5Y'];

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="p-4 text-[12px] text-[var(--text-tertiary)]">Loading comparison…</div>}>
      <CompareContent />
    </Suspense>
  );
}

function CompareContent() {
  const params = useSearchParams();
  const compareSymbols = useWorkspaceStore((s) => s.compareSymbols);
  const setCompare = useWorkspaceStore((s) => s.setCompare);
  const toggleCompare = useWorkspaceStore((s) => s.toggleCompare);
  const toast = useUiStore((s) => s.toast);

  const [addOpen, setAddOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [timeframe, setTimeframe] = useState<Timeframe>('1Y');

  // Seed from the URL once on mount so deep links work.
  const urlSymbols = params.get('symbols');
  useEffect(() => {
    if (!urlSymbols) return;
    const list = urlSymbols.split(',').map((s) => s.trim().toUpperCase()).filter((s) => getAsset(s));
    if (list.length) setCompare(list);
  }, [urlSymbols, setCompare]);

  const symbols = useMemo(() => compareSymbols.filter((s) => getAsset(s)), [compareSymbols]);
  const quotes = useLiveQuotes(symbols);

  const rows = useMemo(
    () =>
      symbols.map((s) => {
        const asset = getAsset(s)!;
        const f = getFundamentals(s);
        const tech = technicalSnapshot(getSeries(s, '1Y'));
        return { symbol: s, asset, fundamentals: f, technical: tech };
      }),
    [symbols],
  );

  const normalised = useMemo(() => {
    if (!symbols.length) return [];
    const seriesList = symbols.map((s) => getSeries(s, timeframe));
    const n = Math.min(...seriesList.map((x) => x.length));
    if (n < 2) return [];
    const out: Record<string, number>[] = [];
    for (let i = 0; i < n; i++) {
      const row: Record<string, number> = { t: seriesList[0][seriesList[0].length - n + i].t };
      symbols.forEach((s, k) => {
        const series = seriesList[k];
        const base = series[series.length - n].c;
        row[s] = Number(((series[series.length - n + i].c / base) * 100).toFixed(2));
      });
      out.push(row);
    }
    return out;
  }, [symbols, timeframe]);

  const debounced = useDebounced(query, 130);
  const results = useMemo(
    () => (debounced ? runSearch(debounced, { limit: 10, kinds: ['asset'], includeQuotes: false }) : []),
    [debounced],
  );

  /** Normalise metrics to a 0-100 scale for the radar profile. */
  const radarSeries = useMemo(() => {
    if (!rows.length) return { metrics: [] as string[], series: [] as { name: string; values: number[] }[] };
    const metrics = ['Growth', 'Profitability', 'Valuation', 'Momentum', 'Stability', 'Quality'];

    const scale = (v: number, lo: number, hi: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));

    const series = rows.map((r) => {
      const k = r.fundamentals.keyStats;
      const perf = performanceOver(r.symbol, '1Y');
      return {
        name: r.symbol,
        values: [
          scale(k.revenueGrowth, -10, 40),
          scale(k.profitMargin, 0, 40),
          // Lower multiple scores higher.
          k.trailingPE ? 100 - scale(k.trailingPE, 5, 70) : 50,
          scale(perf, -30, 60),
          100 - scale(r.fundamentals.risk.volatilityRisk, 0, 100),
          scale(k.returnOnEquity, 0, 45),
        ].map((v) => Math.round(v)),
      };
    });

    return { metrics, series };
  }, [rows]);

  function exportComparison() {
    const csv = toCsv(rows, [
      { key: 'symbol', label: 'Symbol', value: (r) => r.symbol },
      { key: 'name', label: 'Name', value: (r) => r.asset.name },
      { key: 'price', label: 'Price', value: (r) => quotes.find((q) => q.symbol === r.symbol)?.price ?? '' },
      { key: 'changePercent', label: 'Change %', value: (r) => quotes.find((q) => q.symbol === r.symbol)?.changePercent ?? '' },
      { key: 'marketCap', label: 'Market Cap', value: (r) => r.fundamentals.keyStats.marketCap },
      { key: 'revenue', label: 'Revenue (latest FY)', value: (r) => r.fundamentals.income[r.fundamentals.income.length - 1]?.revenue ?? '' },
      { key: 'netIncome', label: 'Net Income (latest FY)', value: (r) => r.fundamentals.income[r.fundamentals.income.length - 1]?.netIncome ?? '' },
      { key: 'pe', label: 'P/E', value: (r) => r.fundamentals.keyStats.trailingPE ?? '' },
      { key: 'dividendYield', label: 'Dividend Yield %', value: (r) => r.asset.dividendYield },
      { key: 'debtToEquity', label: 'Debt/Equity', value: (r) => r.fundamentals.keyStats.debtToEquity },
      { key: 'roe', label: 'ROE %', value: (r) => r.fundamentals.keyStats.returnOnEquity },
      { key: 'perf1y', label: '1Y Performance %', value: (r) => performanceOver(r.symbol, '1Y').toFixed(2) },
      { key: 'rating', label: 'Analyst Consensus', value: (r) => r.fundamentals.analystRating.consensus },
      { key: 'risk', label: 'Risk Score', value: (r) => r.fundamentals.risk.overall },
      { key: 'rsi', label: 'RSI (14)', value: (r) => r.technical.rsi14.toFixed(1) },
      { key: 'signal', label: 'Technical Signal', value: (r) => r.technical.signal },
    ]);
    downloadCsv(exportFilename('asset-comparison', 'csv'), csv);
    toast({ title: 'Comparison exported', variant: 'success' });
  }

  if (!symbols.length) {
    return (
      <>
        <PageHeader eyebrow="Research" title="Asset Comparison" description="Compare up to four instruments side by side." />
        <EmptyState
          icon={<GitCompare className="h-5 w-5" />}
          title="Nothing selected"
          description="Add up to four instruments to compare price, fundamentals, technicals and risk."
          action={
            <Button variant="primary" onClick={() => setAddOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add instruments
            </Button>
          }
        />
        <AddModal open={addOpen} onClose={() => setAddOpen(false)} query={query} setQuery={setQuery} results={results} selected={symbols} onToggle={toggleCompare} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Asset Comparison"
        description={`Comparing ${symbols.length} of a maximum 4 instruments across price, fundamentals, technicals and risk.`}
        actions={
          <>
            <Button size="md" variant="secondary" onClick={exportComparison} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export CSV
            </Button>
            <LinkButton
              href={`/reports?type=asset_comparison&symbols=${symbols.join(',')}`}
              size="md"
              variant="secondary"
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Report
            </LinkButton>
            <Button size="md" variant="primary" onClick={() => setAddOpen(true)} disabled={symbols.length >= 4} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add instrument
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {symbols.map((s, i) => {
            const a = getAsset(s)!;
            return (
              <span
                key={s}
                className="flex items-center gap-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-panel-2)] px-2 py-1"
                style={{ borderLeftColor: CHART_COLORS[i % CHART_COLORS.length], borderLeftWidth: 3 }}
              >
                <span aria-hidden>{COUNTRY_FLAGS[a.country]}</span>
                <span className="text-[12px] font-semibold text-[var(--text-primary)]">{s}</span>
                <span className="hidden max-w-[130px] truncate text-[10.5px] text-[var(--text-tertiary)] sm:inline">{a.name}</span>
                <button
                  type="button"
                  onClick={() => toggleCompare(s)}
                  aria-label={`Remove ${s} from comparison`}
                  className="text-[var(--text-tertiary)] transition-colors hover:text-[var(--down)]"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </span>
            );
          })}
        </div>
      </PageHeader>

      <div className="space-y-3 p-3 sm:p-4">
        {/* Summary cards */}
        <div className={cn('grid gap-2', symbols.length <= 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4')}>
          {rows.map((r, i) => {
            const q = quotes.find((x) => x.symbol === r.symbol);
            if (!q) return null;
            return (
              <div key={r.symbol} className="panel p-3" style={{ borderTopColor: CHART_COLORS[i % CHART_COLORS.length], borderTopWidth: 2 }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/markets/${r.symbol}`} className="text-[15px] font-bold text-[var(--text-primary)] hover:text-[var(--accent)]">
                      {r.symbol}
                    </Link>
                    <p className="truncate text-[10.5px] text-[var(--text-tertiary)]">{r.asset.name}</p>
                  </div>
                  <Badge tone="outline" className="shrink-0">{r.asset.sector}</Badge>
                </div>
                <p className="num mt-2 text-[20px] font-bold text-[var(--text-primary)]">{formatPrice(q.price, r.asset.currency)}</p>
                <div className="mt-1">
                  <ChangePill value={q.changePercent} />
                </div>
                <dl className="mt-2 space-y-0.5 text-[10.5px]">
                  <Row label="Market cap" value={formatCompact(q.marketCap, r.asset.currency)} />
                  <Row label="P/E" value={r.fundamentals.keyStats.trailingPE ? formatMultiple(r.fundamentals.keyStats.trailingPE, 1) : 'n/m'} />
                  <Row label="1Y return" value={formatPercent(performanceOver(r.symbol, '1Y'))} tone={performanceOver(r.symbol, '1Y') >= 0 ? 'up' : 'down'} />
                  <Row label="Consensus" value={r.fundamentals.analystRating.consensus} />
                  <Row label="Risk score" value={`${r.fundamentals.risk.overall}/100`} tone={r.fundamentals.risk.overall > 60 ? 'down' : 'up'} />
                </dl>
              </div>
            );
          })}
        </div>

        {/* Normalised performance */}
        <Panel
          title="Relative Performance"
          subtitle="Indexed to 100 at the start of the period"
          actions={
            <Tabs
              variant="segmented"
              size="sm"
              layoutId="compare-tf"
              active={timeframe}
              onChange={(v) => setTimeframe(v as Timeframe)}
              items={TIMEFRAMES.map((t) => ({ id: t, label: t }))}
            />
          }
        >
          {normalised.length ? (
            <NormalisedLineChart data={normalised} series={symbols} height={320} />
          ) : (
            <p className="py-10 text-center text-[12px] text-[var(--text-tertiary)]">Not enough history for this period.</p>
          )}
        </Panel>

        {/* Metric charts */}
        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title="Market Capitalisation">
            <ComparisonBarChart data={rows.map((r) => ({ name: r.symbol, value: r.fundamentals.keyStats.marketCap }))} compact height={200} />
          </Panel>
          <Panel title="Return on Equity">
            <ComparisonBarChart data={rows.map((r) => ({ name: r.symbol, value: Number(r.fundamentals.keyStats.returnOnEquity.toFixed(2)) }))} unit="%" height={200} />
          </Panel>
          <Panel title="1-Year Performance">
            <ComparisonBarChart data={rows.map((r) => ({ name: r.symbol, value: Number(performanceOver(r.symbol, '1Y').toFixed(2)) }))} unit="%" height={200} />
          </Panel>
          <Panel title="Revenue (Latest FY)">
            <ComparisonBarChart
              data={rows.map((r) => ({ name: r.symbol, value: r.fundamentals.income[r.fundamentals.income.length - 1]?.revenue ?? 0 }))}
              compact
              height={200}
            />
          </Panel>
          <Panel title="Net Profit (Latest FY)">
            <ComparisonBarChart
              data={rows.map((r) => ({ name: r.symbol, value: r.fundamentals.income[r.fundamentals.income.length - 1]?.netIncome ?? 0 }))}
              compact
              height={200}
            />
          </Panel>
          <Panel title="Dividend Yield">
            <ComparisonBarChart data={rows.map((r) => ({ name: r.symbol, value: r.asset.dividendYield }))} unit="%" height={200} />
          </Panel>
        </div>

        {/* Radar */}
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="Factor Profile" subtitle="Each axis normalised to 0-100 across the comparison set">
            <ComparisonRadar metrics={radarSeries.metrics} series={radarSeries.series} height={320} />
            <p className="mt-2 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
              Valuation is inverted so a cheaper multiple scores higher; Stability is inverted volatility.
              Scores are relative to the plotted range, not to the whole market.
            </p>
          </Panel>

          <Panel title="Technical Comparison" flush>
            <div className="overflow-x-auto">
              <table className="w-full text-[11.5px]">
                <thead className="bg-[var(--bg-panel-2)]">
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="label-xs px-2 py-1.5 text-left">Indicator</th>
                    {rows.map((r) => (
                      <th key={r.symbol} className="label-xs px-2 py-1.5 text-right">{r.symbol}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <TechRow label="RSI (14)" rows={rows} value={(r) => r.technical.rsi14.toFixed(1)} tone={(r) => (r.technical.rsi14 > 70 ? 'down' : r.technical.rsi14 < 30 ? 'up' : undefined)} />
                  <TechRow label="MACD" rows={rows} value={(r) => r.technical.macd.toFixed(3)} tone={(r) => (r.technical.macd > r.technical.macdSignal ? 'up' : 'down')} />
                  <TechRow label="SMA 50" rows={rows} value={(r) => formatNumber(r.technical.sma50, 2)} />
                  <TechRow label="SMA 200" rows={rows} value={(r) => formatNumber(r.technical.sma200, 2)} />
                  <TechRow label="Trend" rows={rows} value={(r) => (r.technical.sma50 > r.technical.sma200 ? 'Golden' : 'Death')} tone={(r) => (r.technical.sma50 > r.technical.sma200 ? 'up' : 'down')} />
                  <TechRow label="ATR (14)" rows={rows} value={(r) => r.technical.atr14.toFixed(3)} />
                  <TechRow label="Signal Score" rows={rows} value={(r) => String(r.technical.signalScore)} tone={(r) => (r.technical.signalScore >= 18 ? 'up' : r.technical.signalScore <= -18 ? 'down' : undefined)} />
                  <TechRow label="Signal" rows={rows} value={(r) => r.technical.signal.replace('-', ' ')} tone={(r) => (r.technical.signalScore >= 18 ? 'up' : r.technical.signalScore <= -18 ? 'down' : undefined)} />
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        {/* Full metric table */}
        <Panel title="Full Comparison Table" flush>
          <div className="overflow-x-auto">
            <table className="w-full text-[11.5px]">
              <thead className="bg-[var(--bg-panel-2)]">
                <tr className="border-b border-[var(--border-default)]">
                  <th className="label-xs sticky left-0 z-[1] bg-[var(--bg-panel-2)] px-2.5 py-2 text-left">Metric</th>
                  {rows.map((r, i) => (
                    <th key={r.symbol} className="px-2.5 py-2 text-right">
                      <span className="flex items-center justify-end gap-1.5">
                        <span className="h-2 w-2 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="text-[12px] font-semibold text-[var(--text-primary)]">{r.symbol}</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <MetricRow label="Company" rows={rows} value={(r) => r.asset.name} />
                <MetricRow label="Sector" rows={rows} value={(r) => r.asset.sector} />
                <MetricRow label="Exchange" rows={rows} value={(r) => r.asset.exchange} />
                <MetricRow label="Price" rows={rows} value={(r) => formatPrice(quotes.find((q) => q.symbol === r.symbol)?.price ?? 0, r.asset.currency)} bold />
                <MetricRow label="Day change" rows={rows} value={(r) => formatPercent(quotes.find((q) => q.symbol === r.symbol)?.changePercent ?? 0)} tone={(r) => ((quotes.find((q) => q.symbol === r.symbol)?.changePercent ?? 0) >= 0 ? 'up' : 'down')} />
                <MetricRow label="Market capitalisation" rows={rows} value={(r) => formatCompact(r.fundamentals.keyStats.marketCap, r.asset.currency)} />
                <MetricRow label="Enterprise value" rows={rows} value={(r) => formatCompact(r.fundamentals.keyStats.enterpriseValue, r.asset.currency)} />
                <MetricRow label="Revenue (latest FY)" rows={rows} value={(r) => formatCompact(r.fundamentals.income[r.fundamentals.income.length - 1]?.revenue ?? 0, r.asset.currency)} />
                <MetricRow label="Net profit (latest FY)" rows={rows} value={(r) => formatCompact(r.fundamentals.income[r.fundamentals.income.length - 1]?.netIncome ?? 0, r.asset.currency)} />
                <MetricRow label="Profit margin" rows={rows} value={(r) => `${r.fundamentals.keyStats.profitMargin.toFixed(2)}%`} />
                <MetricRow label="P/E ratio" rows={rows} value={(r) => (r.fundamentals.keyStats.trailingPE ? formatMultiple(r.fundamentals.keyStats.trailingPE, 1) : 'n/m')} />
                <MetricRow label="Forward P/E" rows={rows} value={(r) => (r.fundamentals.keyStats.forwardPE ? formatMultiple(r.fundamentals.keyStats.forwardPE, 1) : 'n/m')} />
                <MetricRow label="Price / sales" rows={rows} value={(r) => (r.fundamentals.keyStats.priceToSales ? formatMultiple(r.fundamentals.keyStats.priceToSales, 2) : 'n/m')} />
                <MetricRow label="EV / EBITDA" rows={rows} value={(r) => (r.fundamentals.keyStats.evToEbitda ? formatMultiple(r.fundamentals.keyStats.evToEbitda, 2) : 'n/m')} />
                <MetricRow label="Dividend yield" rows={rows} value={(r) => (r.asset.dividendYield > 0 ? `${r.asset.dividendYield.toFixed(2)}%` : '—')} />
                <MetricRow label="Total debt / equity" rows={rows} value={(r) => formatNumber(r.fundamentals.keyStats.debtToEquity, 2)} tone={(r) => (r.fundamentals.keyStats.debtToEquity > 2 ? 'down' : undefined)} />
                <MetricRow label="Return on equity" rows={rows} value={(r) => `${r.fundamentals.keyStats.returnOnEquity.toFixed(2)}%`} tone={(r) => (r.fundamentals.keyStats.returnOnEquity > 15 ? 'up' : undefined)} />
                <MetricRow label="Revenue growth" rows={rows} value={(r) => formatPercent(r.fundamentals.keyStats.revenueGrowth)} tone={(r) => (r.fundamentals.keyStats.revenueGrowth >= 0 ? 'up' : 'down')} />
                <MetricRow label="Earnings growth" rows={rows} value={(r) => formatPercent(r.fundamentals.keyStats.earningsGrowth)} tone={(r) => (r.fundamentals.keyStats.earningsGrowth >= 0 ? 'up' : 'down')} />
                {TIMEFRAMES.map((tf) => (
                  <MetricRow
                    key={tf}
                    label={`${tf} performance`}
                    rows={rows}
                    value={(r) => formatPercent(performanceOver(r.symbol, tf))}
                    tone={(r) => (performanceOver(r.symbol, tf) >= 0 ? 'up' : 'down')}
                  />
                ))}
                <MetricRow label="Beta" rows={rows} value={(r) => formatNumber(r.asset.beta, 2)} />
                <MetricRow label="Analyst consensus" rows={rows} value={(r) => r.fundamentals.analystRating.consensus} />
                <MetricRow label="Mean price target" rows={rows} value={(r) => formatPrice(r.fundamentals.analystRating.targetMean, r.asset.currency)} />
                <MetricRow
                  label="Implied upside"
                  rows={rows}
                  value={(r) => {
                    const price = quotes.find((q) => q.symbol === r.symbol)?.price ?? 0;
                    return price ? formatPercent(((r.fundamentals.analystRating.targetMean - price) / price) * 100) : '—';
                  }}
                  tone={(r) => {
                    const price = quotes.find((q) => q.symbol === r.symbol)?.price ?? 0;
                    return r.fundamentals.analystRating.targetMean >= price ? 'up' : 'down';
                  }}
                />
                <MetricRow label="Risk score" rows={rows} value={(r) => `${r.fundamentals.risk.overall}/100`} tone={(r) => (r.fundamentals.risk.overall > 60 ? 'down' : 'up')} />
                <MetricRow label="Max drawdown (1Y)" rows={rows} value={(r) => `${r.fundamentals.risk.maxDrawdown.toFixed(1)}%`} tone={() => 'down'} />
                <MetricRow label="Sharpe ratio" rows={rows} value={(r) => r.fundamentals.risk.sharpeRatio.toFixed(2)} tone={(r) => (r.fundamentals.risk.sharpeRatio > 1 ? 'up' : undefined)} />
                <MetricRow label="ESG score" rows={rows} value={(r) => `${r.fundamentals.esg.total}/100`} />
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <AddModal open={addOpen} onClose={() => setAddOpen(false)} query={query} setQuery={setQuery} results={results} selected={symbols} onToggle={toggleCompare} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Fragments                                  */
/* -------------------------------------------------------------------------- */

type CompareRow = {
  symbol: string;
  asset: NonNullable<ReturnType<typeof getAsset>>;
  fundamentals: ReturnType<typeof getFundamentals>;
  technical: ReturnType<typeof technicalSnapshot>;
};

function MetricRow({
  label,
  rows,
  value,
  tone,
  bold,
}: {
  label: string;
  rows: CompareRow[];
  value: (r: CompareRow) => string;
  tone?: (r: CompareRow) => 'up' | 'down' | undefined;
  bold?: boolean;
}) {
  return (
    <tr className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-hover)]">
      <td className="sticky left-0 z-[1] bg-[var(--bg-panel)] px-2.5 py-1.5 text-[var(--text-tertiary)]">{label}</td>
      {rows.map((r) => {
        const t = tone?.(r);
        return (
          <td
            key={r.symbol}
            className={cn(
              'num px-2.5 py-1.5 text-right',
              bold && 'font-semibold',
              t === 'up' ? 'text-up' : t === 'down' ? 'text-down' : 'text-[var(--text-primary)]',
            )}
          >
            {value(r)}
          </td>
        );
      })}
    </tr>
  );
}

function TechRow({
  label,
  rows,
  value,
  tone,
}: {
  label: string;
  rows: CompareRow[];
  value: (r: CompareRow) => string;
  tone?: (r: CompareRow) => 'up' | 'down' | undefined;
}) {
  return (
    <tr className="border-b border-[var(--border-subtle)] last:border-0">
      <td className="px-2 py-1.5 text-[var(--text-tertiary)]">{label}</td>
      {rows.map((r) => {
        const t = tone?.(r);
        return (
          <td key={r.symbol} className={cn('num px-2 py-1.5 text-right capitalize', t === 'up' ? 'text-up' : t === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
            {value(r)}
          </td>
        );
      })}
    </tr>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-[var(--text-tertiary)]">{label}</dt>
      <dd className={cn('num font-medium', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-secondary)]')}>
        {value}
      </dd>
    </div>
  );
}

function AddModal({
  open,
  onClose,
  query,
  setQuery,
  results,
  selected,
  onToggle,
}: {
  open: boolean;
  onClose: () => void;
  query: string;
  setQuery: (v: string) => void;
  results: ReturnType<typeof runSearch>;
  selected: string[];
  onToggle: (s: string) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Add to comparison" description="Select up to four instruments. Adding a fifth replaces the oldest." size="md">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by symbol, company or sector…"
        leftIcon={<Search className="h-3.5 w-3.5" />}
        data-autofocus
        aria-label="Search instruments"
      />
      <div className="mt-2 max-h-[46vh] space-y-1 overflow-y-auto">
        {results.map((r) => {
          const a = getAsset(r.id)!;
          const inSet = selected.includes(r.id);
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onToggle(r.id)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded border px-2.5 py-2 text-left transition-colors',
                inSet ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]' : 'border-[var(--border-subtle)] bg-[var(--bg-panel-2)] hover:border-[var(--accent-border)]',
              )}
            >
              <span aria-hidden>{COUNTRY_FLAGS[a.country]}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                <span className="block truncate text-[10.5px] text-[var(--text-tertiary)]">{a.name} · {a.exchange}</span>
              </span>
              <Badge tone={inSet ? 'accent' : 'outline'} className="shrink-0">{inSet ? 'Selected' : a.type}</Badge>
            </button>
          );
        })}
        {!results.length && (
          <p className="py-6 text-center text-[12px] text-[var(--text-tertiary)]">
            {query ? `No instruments match "${query}".` : 'Start typing to search the instrument universe.'}
          </p>
        )}
      </div>
    </Modal>
  );
}
