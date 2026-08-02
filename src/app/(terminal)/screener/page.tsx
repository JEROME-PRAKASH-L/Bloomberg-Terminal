'use client';

/**
 * Stock screener — 18 filter criteria over the equity universe.
 *
 * Filters are held in one state object so presets, saved screens and the URL
 * all speak the same language. Results are computed synchronously (the universe
 * is small enough) and every column is sortable and exportable.
 */

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  BookmarkPlus,
  Check,
  Download,
  Filter,
  GitCompare,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { AnalystRating, ScreenerFilters, ScreenerRow, Sector, CountryCode } from '@/types/market';
import { runScreener, SCREEN_PRESETS, SCREENER_COLUMNS } from '@/lib/market/screener';
import { EXCHANGES, INDUSTRIES, SECTORS, COUNTRY_FLAGS, COUNTRY_NAMES } from '@/lib/market/universe';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useDebounced } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { ChangePill } from '@/components/market/PriceChange';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatMultiple, formatNumber, formatPercent, formatPrice } from '@/lib/utils/format';

const RATINGS: AnalystRating['consensus'][] = ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'];

export default function ScreenerPage() {
  return (
    <Suspense fallback={<div className="p-4 text-[12px] text-[var(--text-tertiary)]">Loading screener…</div>}>
      <ScreenerContent />
    </Suspense>
  );
}

function ScreenerContent() {
  const params = useSearchParams();
  const router = useRouter();
  const savedScreens = useWorkspaceStore((s) => s.savedScreens);
  const saveScreen = useWorkspaceStore((s) => s.saveScreen);
  const deleteScreen = useWorkspaceStore((s) => s.deleteScreen);
  const watchlists = useWorkspaceStore((s) => s.watchlists);
  const addToWatchlist = useWorkspaceStore((s) => s.addToWatchlist);
  const setCompare = useWorkspaceStore((s) => s.setCompare);
  const toast = useUiStore((s) => s.toast);

  const presetId = params.get('preset');
  const initialFilters: ScreenerFilters = useMemo(() => {
    const preset = SCREEN_PRESETS.find((p) => p.id === presetId);
    return preset ? { ...preset.filters } : { sortBy: 'marketCap', sortDir: 'desc' };
  }, [presetId]);

  const [filters, setFilters] = useState<ScreenerFilters>(initialFilters);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saveOpen, setSaveOpen] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [screenName, setScreenName] = useState('');
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    new Set(SCREENER_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key as string)),
  );

  const debouncedQuery = useDebounced(query, 180);

  const { rows, total } = useMemo(
    () => runScreener({ ...filters, query: debouncedQuery || undefined }),
    [filters, debouncedQuery],
  );

  function patch(next: Partial<ScreenerFilters>) {
    setFilters((f) => ({ ...f, ...next }));
  }

  function toggleArray<T>(key: keyof ScreenerFilters, value: T) {
    setFilters((f) => {
      const current = (f[key] as T[] | undefined) ?? [];
      const exists = current.includes(value);
      const next = exists ? current.filter((v) => v !== value) : [...current, value];
      return { ...f, [key]: next.length ? next : undefined };
    });
  }

  function reset() {
    setFilters({ sortBy: 'marketCap', sortDir: 'desc' });
    setQuery('');
    setSelected(new Set());
    router.replace('/screener');
  }

  const activeFilterCount = useMemo(
    () =>
      Object.entries(filters).filter(
        ([k, v]) => !['sortBy', 'sortDir', 'limit', 'query'].includes(k) && v != null && (!Array.isArray(v) || v.length > 0),
      ).length,
    [filters],
  );

  function exportResults() {
    const cols = SCREENER_COLUMNS.filter((c) => visibleColumns.has(c.key as string));
    const csv = toCsv(rows, cols.map((c) => ({
      key: c.key as string,
      label: c.label,
      value: (r: ScreenerRow) => r[c.key] as string | number,
    })));
    downloadCsv(exportFilename('screener-results', 'csv'), csv);
    toast({ title: `${rows.length} results exported`, variant: 'success' });
  }

  function addSelectedToWatchlist(watchlistId: string) {
    let added = 0;
    for (const symbol of selected) {
      addToWatchlist(watchlistId, symbol);
      added += 1;
    }
    setWatchOpen(false);
    setSelected(new Set());
    toast({
      title: `${added} instrument${added === 1 ? '' : 's'} added`,
      description: watchlists.find((w) => w.id === watchlistId)?.name,
      variant: 'success',
      action: { label: 'Open watchlists', href: '/watchlists' },
    });
  }

  const columns: Column<ScreenerRow>[] = useMemo(() => {
    const map: Record<string, Column<ScreenerRow>> = {
      symbol: {
        key: 'symbol',
        header: 'Symbol',
        accessor: (r) => r.symbol,
        width: '108px',
        sticky: true,
        cell: (r) => (
          <Link href={`/markets/${r.symbol}`} className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">
            <span className="text-[10px]" aria-hidden>{COUNTRY_FLAGS[r.country]}</span>
            {r.symbol}
          </Link>
        ),
      },
      name: { key: 'name', header: 'Name', accessor: (r) => r.name, hideBelow: 'md', cell: (r) => <span className="block max-w-[190px] truncate text-[var(--text-secondary)]">{r.name}</span> },
      price: { key: 'price', header: 'Price', align: 'right', accessor: (r) => r.price, cell: (r) => <span className="num">{formatPrice(r.price, r.currency)}</span> },
      changePercent: { key: 'changePercent', header: 'Chg %', align: 'right', accessor: (r) => r.changePercent, cell: (r) => <ChangePill value={r.changePercent} size="xs" /> },
      marketCap: { key: 'marketCap', header: 'Mkt Cap', align: 'right', accessor: (r) => r.marketCap, cell: (r) => <span className="num">{formatCompact(r.marketCap, r.currency)}</span> },
      volume: { key: 'volume', header: 'Volume', align: 'right', accessor: (r) => r.volume, hideBelow: 'sm', cell: (r) => <span className="num text-[var(--text-secondary)]">{formatCompact(r.volume)}</span> },
      peRatio: { key: 'peRatio', header: 'P/E', align: 'right', accessor: (r) => r.peRatio ?? Number.MAX_SAFE_INTEGER, cell: (r) => <span className="num">{r.peRatio ? formatMultiple(r.peRatio, 1) : 'n/m'}</span> },
      dividendYield: { key: 'dividendYield', header: 'Div Yld', align: 'right', accessor: (r) => r.dividendYield, cell: (r) => <span className="num">{r.dividendYield > 0 ? `${r.dividendYield.toFixed(2)}%` : '—'}</span> },
      revenueGrowth: { key: 'revenueGrowth', header: 'Rev Gr', align: 'right', accessor: (r) => r.revenueGrowth, cell: (r) => <span className={cn('num', r.revenueGrowth >= 0 ? 'text-up' : 'text-down')}>{formatPercent(r.revenueGrowth)}</span> },
      profitGrowth: { key: 'profitGrowth', header: 'Profit Gr', align: 'right', accessor: (r) => r.profitGrowth, cell: (r) => <span className={cn('num', r.profitGrowth >= 0 ? 'text-up' : 'text-down')}>{formatPercent(r.profitGrowth)}</span> },
      roe: { key: 'roe', header: 'ROE', align: 'right', accessor: (r) => r.roe, cell: (r) => <span className="num">{r.roe.toFixed(1)}%</span> },
      debtToEquity: { key: 'debtToEquity', header: 'D/E', align: 'right', accessor: (r) => r.debtToEquity, cell: (r) => <span className="num">{formatNumber(r.debtToEquity, 2)}</span> },
      rsi14: {
        key: 'rsi14',
        header: 'RSI',
        align: 'right',
        accessor: (r) => r.rsi14,
        cell: (r) => (
          <span className={cn('num font-semibold', r.rsi14 > 70 ? 'text-down' : r.rsi14 < 30 ? 'text-up' : 'text-[var(--text-secondary)]')}>
            {r.rsi14.toFixed(1)}
          </span>
        ),
      },
      perf52w: { key: 'perf52w', header: '52W Perf', align: 'right', accessor: (r) => r.perf52w, cell: (r) => <ChangePill value={r.perf52w} size="xs" /> },
      analystConsensus: {
        key: 'analystConsensus',
        header: 'Rating',
        accessor: (r) => r.analystConsensus,
        hideBelow: 'lg',
        cell: (r) => (
          <Badge tone={r.analystConsensus.includes('Buy') ? 'up' : r.analystConsensus.includes('Sell') ? 'down' : 'outline'}>
            {r.analystConsensus}
          </Badge>
        ),
      },
      sector: { key: 'sector', header: 'Sector', accessor: (r) => r.sector, hideBelow: 'xl', cell: (r) => <span className="text-[var(--text-tertiary)]">{r.sector}</span> },
      exchange: { key: 'exchange', header: 'Exchange', accessor: (r) => r.exchange, hideBelow: 'xl', cell: (r) => <span className="text-[var(--text-tertiary)]">{r.exchange}</span> },
    };
    return SCREENER_COLUMNS.filter((c) => visibleColumns.has(c.key as string)).map((c) => map[c.key as string]).filter(Boolean);
  }, [visibleColumns]);

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Stock Screener"
        description={`Filter ${total} instruments across valuation, growth, leverage, technicals and analyst coverage.`}
        actions={
          <>
            <Button size="md" variant="ghost" onClick={reset} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
              Reset
            </Button>
            <Button size="md" variant="secondary" onClick={() => setSaveOpen(true)} leftIcon={<Save className="h-3.5 w-3.5" />}>
              Save screen
            </Button>
            <Button size="md" variant="secondary" onClick={exportResults} disabled={!rows.length} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export CSV
            </Button>
          </>
        }
      />

      <div className="grid gap-3 p-3 sm:p-4 xl:grid-cols-[280px_1fr]">
        {/* Filters */}
        <div className="space-y-2">
          <Panel
            title="Filters"
            icon={<Filter className="h-3.5 w-3.5" />}
            actions={activeFilterCount > 0 && <Badge tone="accent">{activeFilterCount} active</Badge>}
            scroll
            className="max-h-[calc(100dvh-190px)]"
          >
            <div className="space-y-3.5">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Symbol, company or industry"
                sizeVariant="sm"
                leftIcon={<Search className="h-3 w-3" />}
                aria-label="Search instruments"
              />

              <FilterGroup label="Country">
                <div className="flex flex-wrap gap-1">
                  {(['US', 'IN'] as CountryCode[]).map((c) => (
                    <Chip
                      key={c}
                      active={filters.countries?.includes(c) ?? false}
                      onClick={() => toggleArray('countries', c)}
                    >
                      {COUNTRY_FLAGS[c]} {COUNTRY_NAMES[c]}
                    </Chip>
                  ))}
                </div>
              </FilterGroup>

              <FilterGroup label="Exchange">
                <div className="flex flex-wrap gap-1">
                  {EXCHANGES.filter((e) => ['NASDAQ', 'NYSE', 'NSE', 'NYSEARCA'].includes(e)).map((e) => (
                    <Chip key={e} active={filters.exchanges?.includes(e) ?? false} onClick={() => toggleArray('exchanges', e)}>
                      {e}
                    </Chip>
                  ))}
                </div>
              </FilterGroup>

              <FilterGroup label="Sector">
                <div className="flex flex-wrap gap-1">
                  {SECTORS.filter((s) => !['Digital Assets', 'Currencies', 'Commodities', 'Fixed Income'].includes(s)).map((s) => (
                    <Chip key={s} active={filters.sectors?.includes(s as Sector) ?? false} onClick={() => toggleArray('sectors', s as Sector)}>
                      {s}
                    </Chip>
                  ))}
                </div>
              </FilterGroup>

              <FilterGroup label="Industry">
                <Select
                  sizeVariant="sm"
                  value={filters.industries?.[0] ?? ''}
                  onChange={(e) => patch({ industries: e.target.value ? [e.target.value] : undefined })}
                  options={[{ value: '', label: 'All industries' }, ...INDUSTRIES.map((i) => ({ value: i, label: i }))]}
                  aria-label="Industry"
                />
              </FilterGroup>

              <RangeGroup
                label="Price range"
                minValue={filters.priceMin}
                maxValue={filters.priceMax}
                onMin={(v) => patch({ priceMin: v })}
                onMax={(v) => patch({ priceMax: v })}
              />

              <FilterGroup label="Market capitalisation">
                <Select
                  sizeVariant="sm"
                  value={String(filters.marketCapMin ?? '')}
                  onChange={(e) => patch({ marketCapMin: e.target.value ? Number(e.target.value) : undefined })}
                  options={[
                    { value: '', label: 'Any size' },
                    { value: '200000000000', label: 'Mega cap (> $200B)' },
                    { value: '10000000000', label: 'Large cap (> $10B)' },
                    { value: '2000000000', label: 'Mid cap (> $2B)' },
                    { value: '300000000', label: 'Small cap (> $300M)' },
                  ]}
                  aria-label="Market capitalisation"
                />
              </FilterGroup>

              <RangeGroup
                label="P/E ratio"
                minValue={filters.peMin}
                maxValue={filters.peMax}
                onMin={(v) => patch({ peMin: v })}
                onMax={(v) => patch({ peMax: v })}
              />

              <RangeGroup
                label="Dividend yield (%)"
                minValue={filters.dividendYieldMin}
                maxValue={filters.dividendYieldMax}
                onMin={(v) => patch({ dividendYieldMin: v })}
                onMax={(v) => patch({ dividendYieldMax: v })}
              />

              <FilterGroup label="Minimum volume">
                <Input
                  type="number"
                  sizeVariant="sm"
                  value={filters.volumeMin ?? ''}
                  onChange={(e) => patch({ volumeMin: e.target.value ? Number(e.target.value) : undefined })}
                  placeholder="e.g. 1000000"
                  aria-label="Minimum volume"
                />
              </FilterGroup>

              <div className="grid grid-cols-2 gap-2">
                <FilterGroup label="Min revenue growth %">
                  <Input
                    type="number"
                    sizeVariant="sm"
                    value={filters.revenueGrowthMin ?? ''}
                    onChange={(e) => patch({ revenueGrowthMin: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="0"
                    aria-label="Minimum revenue growth"
                  />
                </FilterGroup>
                <FilterGroup label="Min profit growth %">
                  <Input
                    type="number"
                    sizeVariant="sm"
                    value={filters.profitGrowthMin ?? ''}
                    onChange={(e) => patch({ profitGrowthMin: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="0"
                    aria-label="Minimum profit growth"
                  />
                </FilterGroup>
                <FilterGroup label="Max debt/equity">
                  <Input
                    type="number"
                    step="0.1"
                    sizeVariant="sm"
                    value={filters.debtToEquityMax ?? ''}
                    onChange={(e) => patch({ debtToEquityMax: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="2.0"
                    aria-label="Maximum debt to equity"
                  />
                </FilterGroup>
                <FilterGroup label="Min ROE %">
                  <Input
                    type="number"
                    sizeVariant="sm"
                    value={filters.roeMin ?? ''}
                    onChange={(e) => patch({ roeMin: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="15"
                    aria-label="Minimum return on equity"
                  />
                </FilterGroup>
              </div>

              <RangeGroup
                label="RSI (14)"
                minValue={filters.rsiMin}
                maxValue={filters.rsiMax}
                onMin={(v) => patch({ rsiMin: v })}
                onMax={(v) => patch({ rsiMax: v })}
              />

              <FilterGroup label="Moving-average trend">
                <Select
                  sizeVariant="sm"
                  value={filters.maTrend ?? ''}
                  onChange={(e) => patch({ maTrend: (e.target.value || undefined) as ScreenerFilters['maTrend'] })}
                  options={[
                    { value: '', label: 'Any trend' },
                    { value: 'above-sma50', label: 'Price above 50-day' },
                    { value: 'below-sma50', label: 'Price below 50-day' },
                    { value: 'above-sma200', label: 'Price above 200-day' },
                    { value: 'below-sma200', label: 'Price below 200-day' },
                    { value: 'golden-cross', label: 'Golden cross (50 > 200)' },
                    { value: 'death-cross', label: 'Death cross (50 < 200)' },
                  ]}
                  aria-label="Moving average trend"
                />
              </FilterGroup>

              <RangeGroup
                label="52-week performance (%)"
                minValue={filters.perf52wMin}
                maxValue={filters.perf52wMax}
                onMin={(v) => patch({ perf52wMin: v })}
                onMax={(v) => patch({ perf52wMax: v })}
              />

              <FilterGroup label="Analyst rating">
                <div className="flex flex-wrap gap-1">
                  {RATINGS.map((r) => (
                    <Chip key={r} active={filters.analystRating?.includes(r) ?? false} onClick={() => toggleArray('analystRating', r)}>
                      {r}
                    </Chip>
                  ))}
                </div>
              </FilterGroup>
            </div>
          </Panel>
        </div>

        {/* Results */}
        <div className="space-y-2">
          {/* Presets */}
          <Panel title="Quick Screens" icon={<Sparkles className="h-3.5 w-3.5" />} bodyClassName="p-2">
            <div className="flex flex-wrap gap-1.5">
              {SCREEN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setFilters({ ...p.filters });
                    toast({ title: p.name, description: p.description, variant: 'info' });
                  }}
                  className="rounded border border-[var(--border-default)] bg-[var(--bg-panel-2)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                  title={p.description}
                >
                  {p.name}
                </button>
              ))}
            </div>

            {savedScreens.length > 0 && (
              <>
                <p className="label-xs mt-2.5">Your saved screens</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {savedScreens.map((s) => (
                    <span key={s.id} className="group flex items-center gap-1 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-1">
                      <button
                        type="button"
                        onClick={() => setFilters(s.filters as ScreenerFilters)}
                        className="text-[11px] font-medium text-[var(--accent)]"
                      >
                        {s.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteScreen(s.id);
                          toast({ title: 'Screen deleted', variant: 'info' });
                        }}
                        aria-label={`Delete ${s.name}`}
                        className="text-[var(--text-tertiary)] transition-colors hover:text-[var(--down)]"
                      >
                        <X className="h-2.5 w-2.5" aria-hidden />
                      </button>
                    </span>
                  ))}
                </div>
              </>
            )}
          </Panel>

          <Panel
            title={`Results — ${rows.length} instrument${rows.length === 1 ? '' : 's'}`}
            subtitle={selected.size ? `${selected.size} selected` : undefined}
            actions={
              <>
                {selected.size > 0 && (
                  <>
                    <Button size="xs" variant="secondary" onClick={() => setWatchOpen(true)} leftIcon={<Star className="h-2.5 w-2.5" />}>
                      Add to watchlist
                    </Button>
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => {
                        const syms = [...selected].slice(0, 4);
                        setCompare(syms);
                        router.push(`/compare?symbols=${syms.join(',')}`);
                      }}
                      leftIcon={<GitCompare className="h-2.5 w-2.5" />}
                    >
                      Compare
                    </Button>
                  </>
                )}
                <ColumnPicker visible={visibleColumns} onChange={setVisibleColumns} />
              </>
            }
            flush
          >
            <DataTable
              data={rows}
              columns={columns}
              rowKey={(r) => r.symbol}
              onRowClick={(r) => router.push(`/markets/${r.symbol}`)}
              selectable
              selected={selected}
              onSelectionChange={setSelected}
              maxHeight="calc(100dvh - 300px)"
              emptyTitle="No instruments match your filters"
              emptyDescription="Loosen a criterion or start from one of the quick screens above."
              defaultSort={{ key: filters.sortBy ?? 'marketCap', dir: filters.sortDir ?? 'desc' }}
            />
          </Panel>
        </div>
      </div>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save screen"
        description="Saved screens store the full filter set and can be reloaded in one click."
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!screenName.trim()}
              onClick={() => {
                saveScreen(screenName.trim(), filters as Record<string, unknown>);
                setScreenName('');
                setSaveOpen(false);
                toast({ title: 'Screen saved', variant: 'success' });
              }}
              leftIcon={<BookmarkPlus className="h-3 w-3" />}
            >
              Save
            </Button>
          </>
        }
      >
        <Input label="Screen name" value={screenName} onChange={(e) => setScreenName(e.target.value)} placeholder="e.g. Cheap quality compounders" data-autofocus />
        <p className="mt-2 text-[11px] text-[var(--text-tertiary)]">
          {activeFilterCount} filter{activeFilterCount === 1 ? '' : 's'} will be stored with this screen.
        </p>
      </Modal>

      <Modal open={watchOpen} onClose={() => setWatchOpen(false)} title="Add to watchlist" description={`${selected.size} instrument${selected.size === 1 ? '' : 's'} selected.`} size="sm">
        <div className="space-y-1.5">
          {watchlists.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => addSelectedToWatchlist(w.id)}
              className="flex w-full items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2 text-left transition-colors hover:border-[var(--accent-border)]"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: w.color }} />
              <span className="flex-1 text-[12.5px] font-medium text-[var(--text-primary)]">{w.name}</span>
              <span className="text-[10.5px] text-[var(--text-tertiary)]">{w.items.length} items</span>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Fragments                                  */
/* -------------------------------------------------------------------------- */

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="label-xs mb-1">{label}</p>
      {children}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded border px-1.5 py-0.5 text-[10.5px] font-medium transition-colors',
        active
          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
          : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
      )}
    >
      {children}
    </button>
  );
}

function RangeGroup({
  label,
  minValue,
  maxValue,
  onMin,
  onMax,
}: {
  label: string;
  minValue?: number;
  maxValue?: number;
  onMin: (v: number | undefined) => void;
  onMax: (v: number | undefined) => void;
}) {
  return (
    <FilterGroup label={label}>
      <div className="flex items-center gap-1.5">
        <Input
          type="number"
          sizeVariant="sm"
          value={minValue ?? ''}
          onChange={(e) => onMin(e.target.value ? Number(e.target.value) : undefined)}
          placeholder="Min"
          aria-label={`${label} minimum`}
        />
        <span className="text-[var(--text-tertiary)]">–</span>
        <Input
          type="number"
          sizeVariant="sm"
          value={maxValue ?? ''}
          onChange={(e) => onMax(e.target.value ? Number(e.target.value) : undefined)}
          placeholder="Max"
          aria-label={`${label} maximum`}
        />
      </div>
    </FilterGroup>
  );
}

function ColumnPicker({
  visible,
  onChange,
}: {
  visible: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="xs" variant="ghost" onClick={() => setOpen(true)}>
        Columns ({visible.size})
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Visible columns" size="sm">
        <div className="grid grid-cols-2 gap-1">
          {SCREENER_COLUMNS.map((c) => {
            const key = c.key as string;
            const on = visible.has(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  const next = new Set(visible);
                  if (on) next.delete(key);
                  else next.add(key);
                  onChange(next);
                }}
                className={cn(
                  'flex items-center gap-1.5 rounded border px-2 py-1 text-left text-[11.5px] transition-colors',
                  on
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)]',
                )}
              >
                <span className={cn('flex h-3 w-3 shrink-0 items-center justify-center rounded-sm border', on ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--border-strong)]')}>
                  {on && <Check className="h-2 w-2 text-black" aria-hidden />}
                </span>
                {c.label}
              </button>
            );
          })}
        </div>
      </Modal>
    </>
  );
}
