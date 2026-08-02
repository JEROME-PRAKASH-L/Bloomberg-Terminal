'use client';

/**
 * Professional report generator.
 *
 * Configure a report, preview its structure, then export as a multi-page vector
 * PDF (cover, executive summary, charts, statements, technicals, risk, findings,
 * conclusion, disclaimer) or as CSV. Generated reports are saved to a library.
 */

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  BookOpenCheck,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Mail,
  Printer,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { ReportConfig, ReportType, ReportSectionToggle } from '@/types/app';
import type { Timeframe } from '@/types/market';
import { getAsset, COUNTRY_FLAGS, SECTORS } from '@/lib/market/universe';
import { search as runSearch } from '@/lib/market/search';
import { lastTradingDay } from '@/lib/market/series';
import { valuePortfolio } from '@/lib/market/portfolio';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useAuthStore } from '@/lib/store/auth';
import { useUiStore } from '@/lib/store/ui';
import { useDebounced } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea, Toggle } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { DataTable } from '@/components/ui/DataTable';
import { REPORT_TYPE_LABELS } from '@/lib/export/reportTypes';
import { buildExecutiveSummary } from '@/lib/export/summary';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { getQuote } from '@/lib/market/quotes';
import { cn } from '@/lib/utils/cn';
import { DISCLAIMER_TEXT } from '@/lib/constants';
import { formatDate, formatPercent, formatPrice } from '@/lib/utils/format';

const MS_DAY = 86_400_000;

const REPORT_TYPES: { id: ReportType; label: string; description: string; needsSymbols: boolean }[] = [
  { id: 'daily_market', label: 'Daily Market Report', description: 'Session recap across indices, breadth, sectors and movers.', needsSymbols: false },
  { id: 'weekly_market', label: 'Weekly Market Report', description: 'Weekly cross-asset review with rotation and macro context.', needsSymbols: false },
  { id: 'company_analysis', label: 'Company Analysis', description: 'Deep dive on one or more instruments with full statements.', needsSymbols: true },
  { id: 'portfolio_performance', label: 'Portfolio Performance', description: 'Holdings, attribution, allocation and risk analytics.', needsSymbols: false },
  { id: 'technical_analysis', label: 'Technical Analysis', description: 'Indicator panel, levels and chart study per instrument.', needsSymbols: true },
  { id: 'economic_outlook', label: 'Economic Outlook', description: 'Macro indicators, rates and the upcoming release calendar.', needsSymbols: false },
  { id: 'sector_analysis', label: 'Sector Analysis', description: 'Sector performance, leadership and constituent detail.', needsSymbols: false },
  { id: 'asset_comparison', label: 'Asset Comparison', description: 'Side-by-side comparison of two to four instruments.', needsSymbols: true },
  { id: 'watchlist', label: 'Watchlist Report', description: 'Full analysis of every instrument on a chosen watchlist.', needsSymbols: false },
];

const DEFAULT_SECTIONS: ReportSectionToggle = {
  coverPage: true,
  executiveSummary: true,
  marketOverview: true,
  assetAnalysis: true,
  charts: true,
  financialStatistics: true,
  technicalAnalysis: true,
  newsSummary: true,
  riskAnalysis: true,
  findings: true,
  conclusion: true,
  disclaimer: true,
};

const SECTION_LABELS: Record<keyof ReportSectionToggle, string> = {
  coverPage: 'Cover page',
  executiveSummary: 'Executive summary',
  marketOverview: 'Market overview',
  assetAnalysis: 'Asset analysis',
  charts: 'Charts',
  financialStatistics: 'Financial statistics',
  technicalAnalysis: 'Technical analysis',
  newsSummary: 'News summary',
  riskAnalysis: 'Risk analysis',
  findings: 'Findings',
  conclusion: 'Conclusion',
  disclaimer: 'Disclaimer',
};

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-[12px] text-[var(--text-tertiary)]">Loading report generator…</div>}>
      <ReportsContent />
    </Suspense>
  );
}

function ReportsContent() {
  const params = useSearchParams();
  const portfolios = useWorkspaceStore((s) => s.portfolios);
  const activePortfolioId = useWorkspaceStore((s) => s.activePortfolioId);
  const watchlists = useWorkspaceStore((s) => s.watchlists);
  const reports = useWorkspaceStore((s) => s.reports);
  const saveReport = useWorkspaceStore((s) => s.saveReport);
  const deleteReport = useWorkspaceStore((s) => s.deleteReport);
  const user = useAuthStore((s) => s.user);
  const toast = useUiStore((s) => s.toast);

  const today = useMemo(() => new Date(lastTradingDay() * MS_DAY).toISOString().slice(0, 10), []);
  const monthAgo = useMemo(() => new Date((lastTradingDay() - 30) * MS_DAY).toISOString().slice(0, 10), []);

  const initialType = (params.get('type') as ReportType) ?? 'company_analysis';
  const initialSymbols = (params.get('symbols') ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => s && getAsset(s));

  const [type, setType] = useState<ReportType>(REPORT_TYPES.some((t) => t.id === initialType) ? initialType : 'company_analysis');
  const [title, setTitle] = useState('');
  const [symbols, setSymbols] = useState<string[]>(initialSymbols.length ? initialSymbols : ['AAPL']);
  const [portfolioId, setPortfolioId] = useState(params.get('portfolio') ?? activePortfolioId ?? portfolios[0]?.id ?? '');
  const [watchlistId, setWatchlistId] = useState(params.get('watchlist') ?? watchlists[0]?.id ?? '');
  const [sector, setSector] = useState<string>('Technology');
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [timeframe, setTimeframe] = useState<Timeframe>('1Y');
  const [chartTypes, setChartTypes] = useState<('line' | 'candlestick' | 'area' | 'bar')[]>(['area']);
  const [indicators, setIndicators] = useState<string[]>(['SMA 50', 'SMA 200', 'RSI']);
  const [sections, setSections] = useState<ReportSectionToggle>(DEFAULT_SECTIONS);
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');
  const [generating, setGenerating] = useState(false);

  const typeMeta = REPORT_TYPES.find((t) => t.id === type)!;
  const debounced = useDebounced(query, 130);
  const results = useMemo(
    () => (debounced ? runSearch(debounced, { limit: 8, kinds: ['asset'], includeQuotes: false }) : []),
    [debounced],
  );

  const portfolio = portfolios.find((p) => p.id === portfolioId);
  const portfolioSummary = useMemo(() => (portfolio ? valuePortfolio(portfolio) : null), [portfolio]);
  const watchlist = watchlists.find((w) => w.id === watchlistId);

  const effectiveSymbols = useMemo(() => {
    if (type === 'watchlist') return watchlist?.items.map((i) => i.symbol) ?? [];
    if (type === 'portfolio_performance') return portfolioSummary?.holdings.slice(0, 6).map((h) => h.symbol) ?? [];
    return symbols;
  }, [type, watchlist, portfolioSummary, symbols]);

  const resolvedTitle = useMemo(() => {
    if (title.trim()) return title.trim();
    switch (type) {
      case 'company_analysis':
        return `${effectiveSymbols.slice(0, 3).join(', ')} — Company Analysis`;
      case 'portfolio_performance':
        return `${portfolio?.name ?? 'Portfolio'} — Performance Report`;
      case 'watchlist':
        return `${watchlist?.name ?? 'Watchlist'} — Watchlist Report`;
      case 'sector_analysis':
        return `${sector} — Sector Analysis`;
      case 'asset_comparison':
        return `${effectiveSymbols.join(' vs ')} — Comparison`;
      default:
        return REPORT_TYPE_LABELS[type];
    }
  }, [title, type, effectiveSymbols, portfolio, watchlist, sector]);

  const config: ReportConfig = useMemo(
    () => ({
      title: resolvedTitle,
      type,
      symbols: effectiveSymbols,
      portfolioId: portfolioId || undefined,
      watchlistId: watchlistId || undefined,
      sector: type === 'sector_analysis' ? sector : undefined,
      from,
      to,
      timeframe,
      chartTypes,
      indicators,
      sections,
      author: user?.fullName ?? 'FinSphere Pro User',
      notes: notes.trim() || undefined,
    }),
    [resolvedTitle, type, effectiveSymbols, portfolioId, watchlistId, sector, from, to, timeframe, chartTypes, indicators, sections, user, notes],
  );

  const summaryPreview = useMemo(
    () => buildExecutiveSummary(config, portfolioSummary),
    [config, portfolioSummary],
  );

  const enabledSections = useMemo(
    () => (Object.entries(sections) as [keyof ReportSectionToggle, boolean][]).filter(([, v]) => v),
    [sections],
  );

  function handleGeneratePdf() {
    setGenerating(true);
    // Defer so the button can paint its loading state before the synchronous
    // PDF build blocks the main thread.
    window.setTimeout(() => {
      void (async () => {
      try {
        const { downloadReport } = await import('@/lib/export/pdf');
        const { pageCount, sizeKb } = downloadReport({
          config,
          portfolio: portfolioSummary,
          watchlistSymbols: watchlist?.items.map((i) => i.symbol),
        });
        saveReport({
          title: config.title,
          type: config.type,
          config,
          summary: summaryPreview.slice(0, 320),
          pageCount,
          sizeKb,
        });
        toast({
          title: 'Report generated',
          description: `${pageCount} pages · ${sizeKb} KB · saved to your library.`,
          variant: 'success',
        });
      } catch (error) {
        toast({
          title: 'Report generation failed',
          description: error instanceof Error ? error.message : 'Unexpected error.',
          variant: 'error',
        });
      } finally {
        setGenerating(false);
      }
      })();
    }, 40);
  }

  async function handlePrint() {
    const { printReport } = await import('@/lib/export/pdf');
    printReport({ config, portfolio: portfolioSummary, watchlistSymbols: watchlist?.items.map((i) => i.symbol) });
    toast({ title: 'Opening print dialog', variant: 'info' });
  }

  function handleCsv() {
    const rows = effectiveSymbols.filter((s) => getAsset(s)).map((s) => {
      const a = getAsset(s)!;
      const q = getQuote(s);
      return {
        symbol: s,
        name: a.name,
        exchange: a.exchange,
        sector: a.sector,
        price: q.price,
        change: q.change,
        changePercent: q.changePercent,
        open: q.open,
        previousClose: q.previousClose,
        dayHigh: q.dayHigh,
        dayLow: q.dayLow,
        weekHigh52: q.weekHigh52,
        weekLow52: q.weekLow52,
        volume: q.volume,
        marketCap: q.marketCap,
        peRatio: a.peRatio ?? '',
        dividendYield: a.dividendYield,
        beta: a.beta,
      };
    });
    if (!rows.length) {
      toast({ title: 'Nothing to export', description: 'Select at least one instrument.', variant: 'warning' });
      return;
    }
    const csv = toCsv(rows, Object.keys(rows[0]).map((k) => ({ key: k, label: k, value: (r: Record<string, unknown>) => r[k] as string })));
    downloadCsv(exportFilename(config.title, 'csv'), csv);
    toast({ title: 'CSV exported', variant: 'success' });
  }

  function handleShare() {
    const url = `${window.location.origin}/reports?type=${type}&symbols=${effectiveSymbols.join(',')}`;
    void navigator.clipboard.writeText(url).then(
      () => toast({ title: 'Configuration link copied', description: 'Anyone with the link opens this exact report setup.', variant: 'success' }),
      () => toast({ title: 'Could not copy link', variant: 'error' }),
    );
  }

  function handleEmail() {
    const body = encodeURIComponent(
      `${config.title}\n\n${summaryPreview}\n\nGenerated with FinSphere Pro. ${DISCLAIMER_TEXT}`,
    );
    window.location.href = `mailto:?subject=${encodeURIComponent(config.title)}&body=${body}`;
    toast({ title: 'Opening your email client', description: 'Attach the downloaded PDF before sending.', variant: 'info' });
  }

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Report Generator"
        description="Produce branded, multi-page research documents with charts, financial statements, technical analysis and risk assessment."
        actions={
          <>
            <Button size="md" variant="ghost" onClick={handleShare} leftIcon={<Share2 className="h-3.5 w-3.5" />}>
              Share
            </Button>
            <Button size="md" variant="ghost" onClick={handleEmail} leftIcon={<Mail className="h-3.5 w-3.5" />}>
              Email
            </Button>
            <Button size="md" variant="secondary" onClick={handlePrint} leftIcon={<Printer className="h-3.5 w-3.5" />}>
              Print
            </Button>
            <Button size="md" variant="secondary" onClick={handleCsv} leftIcon={<FileSpreadsheet className="h-3.5 w-3.5" />}>
              CSV
            </Button>
            <Button size="md" variant="primary" onClick={handleGeneratePdf} loading={generating} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Generate PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-3 p-3 sm:p-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {/* Type */}
          <Panel title="Report Type" icon={<FileText className="h-3.5 w-3.5" />}>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {REPORT_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={cn(
                    'rounded border p-2.5 text-left transition-colors',
                    type === t.id
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel-2)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <span className={cn('block text-[12.5px] font-semibold', type === t.id ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]')}>
                    {t.label}
                  </span>
                  <span className="mt-0.5 block text-[10.5px] leading-snug text-[var(--text-tertiary)]">{t.description}</span>
                </button>
              ))}
            </div>
          </Panel>

          {/* Configuration */}
          <Panel title="Configuration">
            <div className="space-y-3">
              <Input
                label="Report title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={resolvedTitle}
                hint="Leave blank to use the auto-generated title shown above."
              />

              {typeMeta.needsSymbols && (
                <div>
                  <p className="label-xs mb-1">Instruments</p>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {symbols.map((s) => {
                      const a = getAsset(s);
                      return (
                        <span key={s} className="flex items-center gap-1.5 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-1">
                          <span aria-hidden>{a ? COUNTRY_FLAGS[a.country] : ''}</span>
                          <span className="text-[11.5px] font-semibold text-[var(--accent)]">{s}</span>
                          <button
                            type="button"
                            onClick={() => setSymbols((prev) => prev.filter((x) => x !== s))}
                            aria-label={`Remove ${s}`}
                            className="text-[var(--text-tertiary)] hover:text-[var(--down)]"
                          >
                            <X className="h-2.5 w-2.5" aria-hidden />
                          </button>
                        </span>
                      );
                    })}
                    {!symbols.length && <span className="text-[11px] text-[var(--text-tertiary)]">No instruments selected.</span>}
                  </div>
                  <div className="relative">
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search to add an instrument…"
                      sizeVariant="sm"
                      leftIcon={<Search className="h-3 w-3" />}
                      aria-label="Add instrument to report"
                    />
                    {results.length > 0 && (
                      <div className="absolute z-10 mt-1 max-h-44 w-full overflow-y-auto rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-[var(--shadow-float)]">
                        {results.map((r) => {
                          const a = getAsset(r.id)!;
                          const already = symbols.includes(r.id);
                          return (
                            <button
                              key={r.id}
                              type="button"
                              disabled={already || symbols.length >= 8}
                              onClick={() => {
                                setSymbols((prev) => [...prev, r.id]);
                                setQuery('');
                              }}
                              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40"
                            >
                              <span className="text-[12px] font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                              <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--text-tertiary)]">{a.name}</span>
                              {already && <Check className="h-3 w-3 text-[var(--up)]" aria-hidden />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {type === 'portfolio_performance' && (
                <Select
                  label="Portfolio"
                  value={portfolioId}
                  onChange={(e) => setPortfolioId(e.target.value)}
                  options={portfolios.map((p) => ({ value: p.id, label: p.name }))}
                />
              )}

              {type === 'watchlist' && (
                <Select
                  label="Watchlist"
                  value={watchlistId}
                  onChange={(e) => setWatchlistId(e.target.value)}
                  options={watchlists.map((w) => ({ value: w.id, label: `${w.name} (${w.items.length})` }))}
                />
              )}

              {type === 'sector_analysis' && (
                <Select
                  label="Sector"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  options={SECTORS.map((s) => ({ value: s, label: s }))}
                />
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                <Select
                  label="Chart timeframe"
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value as Timeframe)}
                  options={['1M', '3M', '6M', 'YTD', '1Y', '5Y', 'MAX'].map((t) => ({ value: t, label: t }))}
                />
              </div>

              <div>
                <p className="label-xs mb-1">Chart types</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['area', 'line', 'candlestick', 'bar'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        setChartTypes((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))
                      }
                      className={cn(
                        'rounded border px-2 py-0.5 text-[11px] font-medium capitalize transition-colors',
                        chartTypes.includes(c)
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="label-xs mb-1">Technical indicators</p>
                <div className="flex flex-wrap gap-1.5">
                  {['SMA 20', 'SMA 50', 'SMA 200', 'EMA 12', 'EMA 26', 'Bollinger', 'RSI', 'MACD', 'ATR', 'Support/Resistance'].map((ind) => (
                    <button
                      key={ind}
                      type="button"
                      onClick={() => setIndicators((prev) => (prev.includes(ind) ? prev.filter((x) => x !== ind) : [...prev, ind]))}
                      className={cn(
                        'rounded border px-2 py-0.5 text-[11px] font-medium transition-colors',
                        indicators.includes(ind)
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {ind}
                    </button>
                  ))}
                </div>
              </div>

              <Textarea
                label="Cover note (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Appears as the subtitle on the cover page."
                rows={2}
              />
            </div>
          </Panel>

          {/* Sections */}
          <Panel title="Analysis Sections" subtitle={`${enabledSections.length} of ${Object.keys(sections).length} enabled`}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(sections) as (keyof ReportSectionToggle)[]).map((key) => (
                <Toggle
                  key={key}
                  label={SECTION_LABELS[key]}
                  checked={sections[key]}
                  onChange={(v) => setSections((prev) => ({ ...prev, [key]: v }))}
                />
              ))}
            </div>
          </Panel>

          {/* Library */}
          <Panel title="Report Library" subtitle={`${reports.length} saved report${reports.length === 1 ? '' : 's'}`} flush>
            {!reports.length ? (
              <EmptyState
                compact
                icon={<BookOpenCheck className="h-4 w-4" />}
                title="No saved reports"
                description="Generated reports are saved here with their full configuration."
              />
            ) : (
              <DataTable
                data={reports}
                rowKey={(r) => r.id}
                dense
                columns={[
                  { key: 'title', header: 'Title', accessor: (r) => r.title, cell: (r) => <span className="block max-w-[280px] truncate font-medium text-[var(--text-primary)]">{r.title}</span> },
                  { key: 'type', header: 'Type', accessor: (r) => r.type, hideBelow: 'md', cell: (r) => <Badge tone="outline">{REPORT_TYPE_LABELS[r.type]}</Badge> },
                  { key: 'pages', header: 'Pages', align: 'right', accessor: (r) => r.pageCount, cell: (r) => <span className="num">{r.pageCount}</span> },
                  { key: 'size', header: 'Size', align: 'right', accessor: (r) => r.sizeKb, hideBelow: 'sm', cell: (r) => <span className="num text-[var(--text-tertiary)]">{r.sizeKb} KB</span> },
                  { key: 'created', header: 'Generated', accessor: (r) => r.createdAt, hideBelow: 'md', cell: (r) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(r.createdAt)}</span> },
                  {
                    key: 'actions',
                    header: '',
                    width: '92px',
                    sortable: false,
                    cell: (r) => (
                      <span className="flex justify-end gap-0.5">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => {
                            setType(r.config.type);
                            setTitle(r.config.title);
                            setSymbols(r.config.symbols);
                            setSections(r.config.sections);
                            setTimeframe(r.config.timeframe);
                            toast({ title: 'Configuration loaded', variant: 'info' });
                          }}
                          aria-label="Load configuration"
                          title="Load configuration"
                        >
                          <BookOpenCheck className="h-3 w-3" aria-hidden />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={async () => {
                            const { downloadReport } = await import('@/lib/export/pdf');
                            downloadReport({ config: r.config, portfolio: portfolioSummary });
                            toast({ title: 'Report regenerated', variant: 'success' });
                          }}
                          aria-label="Download again"
                          title="Download again"
                        >
                          <Download className="h-3 w-3" aria-hidden />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => {
                            deleteReport(r.id);
                            toast({ title: 'Report deleted', variant: 'info' });
                          }}
                          aria-label="Delete report"
                          className="text-[var(--down)]"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden />
                        </Button>
                      </span>
                    ),
                  },
                ]}
              />
            )}
          </Panel>
        </div>

        {/* Preview */}
        <aside className="space-y-3">
          <Panel title="Document Preview" subtitle="Structure of the generated PDF">
            {/* Cover mock */}
            <div className="overflow-hidden rounded border border-[var(--border-strong)] bg-[#0c0e13]">
              <div className="h-1 w-full bg-[var(--accent)]" />
              <div className="p-3.5">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-5 w-5 items-center justify-center">
                    <span className="absolute inset-0 rounded-full border border-[var(--accent)]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                  </span>
                  <span className="text-[11px] font-bold text-white">FinSphere Pro</span>
                </div>
                <p className="mt-6 text-[15px] font-bold leading-tight text-white">{resolvedTitle}</p>
                <div className="mt-1.5 h-0.5 w-10 bg-[var(--accent)]" />
                <p className="mt-2 text-[10px] leading-snug text-slate-400">
                  {notes.trim() || `${REPORT_TYPE_LABELS[type]} prepared on the FinSphere Pro terminal.`}
                </p>
                <dl className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-700 pt-3">
                  <PreviewMeta label="Period" value={`${formatDate(from)} — ${formatDate(to)}`} />
                  <PreviewMeta label="Instruments" value={effectiveSymbols.length ? effectiveSymbols.slice(0, 3).join(', ') : 'Market-wide'} />
                  <PreviewMeta label="Author" value={user?.fullName ?? 'FinSphere User'} />
                  <PreviewMeta label="Timeframe" value={timeframe} />
                </dl>
                <p className="mt-4 text-[7.5px] leading-tight text-slate-500">
                  Simulated demo data — not for real trading.
                </p>
              </div>
            </div>

            {/* Contents */}
            <div className="mt-3">
              <p className="label-xs mb-1.5">Table of contents</p>
              <ol className="space-y-0.5">
                {enabledSections.map(([key], i) => (
                  <li key={key} className="flex items-center justify-between text-[11.5px]">
                    <span className="text-[var(--text-secondary)]">
                      <span className="num mr-1.5 text-[var(--text-tertiary)]">{String(i + 1).padStart(2, '0')}</span>
                      {SECTION_LABELS[key]}
                    </span>
                    <Check className="h-3 w-3 text-[var(--up)]" aria-hidden />
                  </li>
                ))}
              </ol>
            </div>
          </Panel>

          <Panel title="Executive Summary Preview">
            <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">{summaryPreview}</p>
          </Panel>

          {effectiveSymbols.length > 0 && (
            <Panel title="Instruments in Scope" bodyClassName="p-0">
              {effectiveSymbols.slice(0, 8).map((s) => {
                const a = getAsset(s);
                if (!a) return null;
                const q = getQuote(s);
                return (
                  <Link
                    key={s}
                    href={`/markets/${s}`}
                    className="flex items-center gap-2 border-b border-[var(--border-subtle)] p-2 last:border-0 transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <span aria-hidden>{COUNTRY_FLAGS[a.country]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11.5px] font-semibold text-[var(--text-primary)]">{s}</span>
                      <span className="block truncate text-[10px] text-[var(--text-tertiary)]">{a.name}</span>
                    </span>
                    <span className="text-right">
                      <span className="num block text-[11.5px]">{formatPrice(q.price, a.currency)}</span>
                      <span className={cn('num block text-[10px]', q.changePercent >= 0 ? 'text-up' : 'text-down')}>
                        {formatPercent(q.changePercent)}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </Panel>
          )}

          <p className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3 text-[10px] leading-relaxed text-[var(--text-tertiary)]">
            {DISCLAIMER_TEXT}
          </p>
        </aside>
      </div>
    </>
  );
}

function PreviewMeta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[7.5px] font-semibold uppercase tracking-wider text-[var(--accent)]">{label}</dt>
      <dd className="truncate text-[10px] font-medium text-slate-200">{value}</dd>
    </div>
  );
}
