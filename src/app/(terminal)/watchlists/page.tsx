'use client';

/**
 * Watchlists — multiple named lists with notes, target prices, reordering and
 * per-list search. Columns are sortable and the whole list exports to CSV.
 */

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Download,
  FileText,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Star,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { WatchlistItem } from '@/types/app';
import { getAsset, COUNTRY_FLAGS } from '@/lib/market/universe';
import { search as runSearch } from '@/lib/market/search';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useLiveQuotes, useDebounced } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button, LinkButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Dropdown } from '@/components/ui/Dropdown';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { AnimatedPrice } from '@/components/market/AnimatedNumber';
import { ChangePill } from '@/components/market/PriceChange';
import { Sparkline } from '@/components/charts/Sparkline';
import { getDailySeries } from '@/lib/market/series';
import { CreateAlertModal } from '@/components/market/CreateAlertModal';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatDate, formatPercent, formatPrice } from '@/lib/utils/format';

const COLORS = ['#f5a623', '#22c55e', '#38bdf8', '#a78bfa', '#f472b6', '#fb923c'];

export default function WatchlistsPage() {
  const router = useRouter();
  const watchlists = useWorkspaceStore((s) => s.watchlists);
  const createWatchlist = useWorkspaceStore((s) => s.createWatchlist);
  const renameWatchlist = useWorkspaceStore((s) => s.renameWatchlist);
  const deleteWatchlist = useWorkspaceStore((s) => s.deleteWatchlist);
  const addToWatchlist = useWorkspaceStore((s) => s.addToWatchlist);
  const removeFromWatchlist = useWorkspaceStore((s) => s.removeFromWatchlist);
  const reorderWatchlist = useWorkspaceStore((s) => s.reorderWatchlist);
  const updateItem = useWorkspaceStore((s) => s.updateWatchlistItem);
  const createAlert = useWorkspaceStore((s) => s.createAlert);
  const toast = useUiStore((s) => s.toast);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editItem, setEditItem] = useState<WatchlistItem | null>(null);
  const [alertSymbol, setAlertSymbol] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [addQuery, setAddQuery] = useState('');

  const active = watchlists.find((w) => w.id === activeId) ?? watchlists[0];
  const items = useMemo(
    () => [...(active?.items ?? [])].sort((a, b) => a.position - b.position),
    [active],
  );

  const symbols = useMemo(() => items.map((i) => i.symbol), [items]);
  const quotes = useLiveQuotes(symbols);

  const quoteMap = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);

  const rows = useMemo(() => {
    const f = filter.toLowerCase();
    return items
      .map((item) => ({ item, quote: quoteMap.get(item.symbol) }))
      .filter((r) => r.quote)
      .filter(
        (r) =>
          !f ||
          r.item.symbol.toLowerCase().includes(f) ||
          (r.quote?.name ?? '').toLowerCase().includes(f),
      );
  }, [items, quoteMap, filter]);

  const debouncedAddQuery = useDebounced(addQuery, 130);
  const addResults = useMemo(
    () =>
      debouncedAddQuery
        ? runSearch(debouncedAddQuery, { limit: 12, kinds: ['asset'], includeQuotes: false })
        : [],
    [debouncedAddQuery],
  );

  const stats = useMemo(() => {
    if (!quotes.length) return null;
    const advancers = quotes.filter((q) => q.changePercent > 0).length;
    const decliners = quotes.filter((q) => q.changePercent < 0).length;
    const avg = quotes.reduce((s, q) => s + q.changePercent, 0) / quotes.length;
    const best = [...quotes].sort((a, b) => b.changePercent - a.changePercent)[0];
    const worst = [...quotes].sort((a, b) => a.changePercent - b.changePercent)[0];
    return { advancers, decliners, avg, best, worst };
  }, [quotes]);

  function handleExport() {
    if (!active) return;
    const csv = toCsv(rows, [
      { key: 'symbol', label: 'Symbol', value: (r) => r.item.symbol },
      { key: 'name', label: 'Name', value: (r) => r.quote?.name ?? '' },
      { key: 'price', label: 'Price', value: (r) => r.quote?.price ?? '' },
      { key: 'change', label: 'Change', value: (r) => r.quote?.change ?? '' },
      { key: 'changePercent', label: 'Change %', value: (r) => r.quote?.changePercent ?? '' },
      { key: 'volume', label: 'Volume', value: (r) => r.quote?.volume ?? '' },
      { key: 'high', label: 'Day High', value: (r) => r.quote?.dayHigh ?? '' },
      { key: 'low', label: 'Day Low', value: (r) => r.quote?.dayLow ?? '' },
      { key: 'marketCap', label: 'Market Cap', value: (r) => r.quote?.marketCap ?? '' },
      { key: 'target', label: 'Target Price', value: (r) => r.item.targetPrice ?? '' },
      { key: 'addedPrice', label: 'Added Price', value: (r) => r.item.addedPrice ?? '' },
      { key: 'note', label: 'Note', value: (r) => r.item.note ?? '' },
    ]);
    downloadCsv(exportFilename(`watchlist-${active.name}`, 'csv'), csv);
    toast({ title: 'Watchlist exported', variant: 'success' });
  }

  function handleCreate() {
    const name = newName.trim();
    if (!name) return;
    const id = createWatchlist(name, undefined, COLORS[watchlists.length % COLORS.length]);
    setActiveId(id);
    setNewName('');
    setCreateOpen(false);
    toast({ title: 'Watchlist created', description: name, variant: 'success' });
  }

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Watchlists"
        description="Track instruments across lists, set target prices, add notes and create alerts without leaving the table."
        actions={
          <>
            <Button size="md" variant="secondary" onClick={handleExport} disabled={!rows.length} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export CSV
            </Button>
            <LinkButton
              href={`/reports?type=watchlist${active ? `&watchlist=${active.id}` : ''}`}
              size="md"
              variant="secondary"
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Report
            </LinkButton>
            <Button size="md" variant="primary" onClick={() => setAddOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add instrument
            </Button>
          </>
        }
      />

      <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[240px_1fr]">
        {/* Lists */}
        <div className="space-y-2">
          <Panel
            title="Your Lists"
            actions={
              <Button size="icon-sm" variant="ghost" onClick={() => setCreateOpen(true)} aria-label="Create watchlist" title="Create watchlist">
                <Plus className="h-3.5 w-3.5" aria-hidden />
              </Button>
            }
            bodyClassName="p-1.5"
          >
            {watchlists.length ? (
              <ul className="space-y-0.5">
                {watchlists.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(w.id)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left transition-colors',
                        active?.id === w.id ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-hover)]',
                      )}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: w.color }} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-[12.5px] font-medium', active?.id === w.id ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]')}>
                          {w.name}
                        </span>
                        <span className="block truncate text-[10px] text-[var(--text-tertiary)]">
                          {w.items.length} instrument{w.items.length === 1 ? '' : 's'}
                        </span>
                      </span>
                      {w.isDefault && <Badge tone="outline" className="shrink-0 px-1 py-0 text-[8px]">Default</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                compact
                icon={<Star className="h-4 w-4" />}
                title="No lists yet"
                description="Create your first watchlist."
                action={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>Create list</Button>}
              />
            )}
          </Panel>

          {stats && (
            <Panel title="List Summary">
              <div className="space-y-1.5 text-[11.5px]">
                <Row label="Instruments" value={String(quotes.length)} />
                <Row label="Advancing" value={String(stats.advancers)} tone="up" />
                <Row label="Declining" value={String(stats.decliners)} tone="down" />
                <Row label="Average change" value={formatPercent(stats.avg)} tone={stats.avg >= 0 ? 'up' : 'down'} />
                <Row label="Best" value={`${stats.best.symbol} ${formatPercent(stats.best.changePercent)}`} tone="up" />
                <Row label="Worst" value={`${stats.worst.symbol} ${formatPercent(stats.worst.changePercent)}`} tone="down" />
              </div>
            </Panel>
          )}
        </div>

        {/* Table */}
        <Panel
          title={active?.name ?? 'Watchlist'}
          subtitle={active?.description ?? undefined}
          icon={<Star className="h-3.5 w-3.5" />}
          actions={
            <>
              <Input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search this list…"
                sizeVariant="sm"
                leftIcon={<Search className="h-3 w-3" />}
                className="w-40"
                aria-label="Search within watchlist"
              />
              {active && (
                <Dropdown
                  label="List actions"
                  trigger={
                    <span className="rounded p-1.5 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]">
                      <MoreVertical className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  }
                  items={[
                    { id: 'rename', label: 'Rename list', icon: <Pencil className="h-3.5 w-3.5" />, onSelect: () => { setNewName(active.name); setRenameOpen(true); } },
                    { id: 'export', label: 'Export CSV', icon: <Download className="h-3.5 w-3.5" />, onSelect: handleExport },
                    { id: 'delete', label: 'Delete list', icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, separatorBefore: true, onSelect: () => setDeleteOpen(true) },
                  ]}
                />
              )}
            </>
          }
          flush
        >
          {!active || !rows.length ? (
            <EmptyState
              icon={<Star className="h-5 w-5" />}
              title={filter ? 'No matches' : 'This list is empty'}
              description={filter ? 'Adjust your search to see more instruments.' : 'Add instruments to start tracking prices, targets and alerts.'}
              action={
                !filter && (
                  <Button variant="primary" onClick={() => setAddOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                    Add instrument
                  </Button>
                )
              }
            />
          ) : (
            <DataTable
              data={rows}
              rowKey={(r) => r.item.symbol}
              onRowClick={(r) => router.push(`/markets/${r.item.symbol}`)}
              defaultSort={{ key: 'changePercent', dir: 'desc' }}
              columns={[
                {
                  key: 'order',
                  header: '',
                  width: '46px',
                  sortable: false,
                  cell: (r, i) => (
                    <span className="flex gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => reorderWatchlist(active.id, i, Math.max(0, i - 1))}
                        disabled={i === 0}
                        aria-label={`Move ${r.item.symbol} up`}
                        className="rounded p-0.5 text-[var(--text-tertiary)] transition-colors hover:text-[var(--accent)] disabled:opacity-25"
                      >
                        <ArrowUp className="h-2.5 w-2.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => reorderWatchlist(active.id, i, Math.min(rows.length - 1, i + 1))}
                        disabled={i === rows.length - 1}
                        aria-label={`Move ${r.item.symbol} down`}
                        className="rounded p-0.5 text-[var(--text-tertiary)] transition-colors hover:text-[var(--accent)] disabled:opacity-25"
                      >
                        <ArrowDown className="h-2.5 w-2.5" aria-hidden />
                      </button>
                    </span>
                  ),
                },
                {
                  key: 'symbol',
                  header: 'Symbol',
                  accessor: (r) => r.item.symbol,
                  width: '110px',
                  cell: (r) => (
                    <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                      <span className="text-[10px]" aria-hidden>{COUNTRY_FLAGS[r.quote!.country]}</span>
                      {r.item.symbol}
                    </span>
                  ),
                },
                {
                  key: 'name',
                  header: 'Name',
                  accessor: (r) => r.quote!.name,
                  hideBelow: 'md',
                  cell: (r) => <span className="block max-w-[190px] truncate text-[var(--text-secondary)]">{r.quote!.name}</span>,
                },
                {
                  key: 'price',
                  header: 'Price',
                  align: 'right',
                  accessor: (r) => r.quote!.price,
                  cell: (r) => <AnimatedPrice value={r.quote!.price} currency={r.quote!.currency} />,
                },
                {
                  key: 'changePercent',
                  header: 'Chg %',
                  align: 'right',
                  accessor: (r) => r.quote!.changePercent,
                  cell: (r) => <ChangePill value={r.quote!.changePercent} />,
                },
                {
                  key: 'dayHigh',
                  header: 'High',
                  align: 'right',
                  accessor: (r) => r.quote!.dayHigh,
                  hideBelow: 'lg',
                  cell: (r) => <span className="num text-up">{formatPrice(r.quote!.dayHigh, r.quote!.currency)}</span>,
                },
                {
                  key: 'dayLow',
                  header: 'Low',
                  align: 'right',
                  accessor: (r) => r.quote!.dayLow,
                  hideBelow: 'lg',
                  cell: (r) => <span className="num text-down">{formatPrice(r.quote!.dayLow, r.quote!.currency)}</span>,
                },
                {
                  key: 'volume',
                  header: 'Volume',
                  align: 'right',
                  accessor: (r) => r.quote!.volume,
                  hideBelow: 'sm',
                  cell: (r) => <span className="num text-[var(--text-secondary)]">{formatCompact(r.quote!.volume)}</span>,
                },
                {
                  key: 'marketCap',
                  header: 'Mkt Cap',
                  align: 'right',
                  accessor: (r) => r.quote!.marketCap,
                  hideBelow: 'xl',
                  cell: (r) => <span className="num text-[var(--text-secondary)]">{r.quote!.marketCap ? formatCompact(r.quote!.marketCap, r.quote!.currency) : '—'}</span>,
                },
                {
                  key: 'target',
                  header: 'Target',
                  align: 'right',
                  accessor: (r) => r.item.targetPrice ?? 0,
                  hideBelow: 'lg',
                  cell: (r) =>
                    r.item.targetPrice ? (
                      <span className="num flex items-center justify-end gap-1">
                        <Target className="h-2.5 w-2.5 text-[var(--accent)]" aria-hidden />
                        {formatPrice(r.item.targetPrice, r.quote!.currency)}
                        <span className={cn('text-[10px]', r.item.targetPrice > r.quote!.price ? 'text-up' : 'text-down')}>
                          ({formatPercent(((r.item.targetPrice - r.quote!.price) / r.quote!.price) * 100)})
                        </span>
                      </span>
                    ) : (
                      <span className="text-[var(--text-tertiary)]">—</span>
                    ),
                },
                {
                  key: 'since',
                  header: 'Since Added',
                  align: 'right',
                  accessor: (r) => (r.item.addedPrice ? ((r.quote!.price - r.item.addedPrice) / r.item.addedPrice) * 100 : 0),
                  hideBelow: 'xl',
                  cell: (r) =>
                    r.item.addedPrice ? (
                      <ChangePill value={((r.quote!.price - r.item.addedPrice) / r.item.addedPrice) * 100} size="xs" />
                    ) : (
                      <span className="text-[var(--text-tertiary)]">—</span>
                    ),
                },
                {
                  key: 'spark',
                  header: '30D',
                  align: 'right',
                  sortable: false,
                  width: '78px',
                  hideBelow: 'md',
                  cell: (r) => (
                    <span className="flex justify-end">
                      <Sparkline data={getDailySeries(r.item.symbol).slice(-32)} width={62} height={18} />
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: '',
                  width: '78px',
                  sortable: false,
                  cell: (r) => (
                    <span className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <Button size="icon-sm" variant="ghost" onClick={() => setEditItem(r.item)} aria-label={`Edit ${r.item.symbol}`} title="Notes and target">
                        <Pencil className="h-3 w-3" aria-hidden />
                      </Button>
                      <Button size="icon-sm" variant="ghost" onClick={() => setAlertSymbol(r.item.symbol)} aria-label={`Alert for ${r.item.symbol}`} title="Create alert">
                        <Bell className="h-3 w-3" aria-hidden />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => {
                          removeFromWatchlist(active.id, r.item.symbol);
                          toast({ title: `${r.item.symbol} removed`, variant: 'info' });
                        }}
                        aria-label={`Remove ${r.item.symbol}`}
                        title="Remove"
                        className="text-[var(--down)]"
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </Button>
                    </span>
                  ),
                },
              ]}
            />
          )}
        </Panel>
      </div>

      {/* Add instrument */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add instrument" description={`Search across all ${'100+'} tracked instruments.`} size="md">
        <Input
          value={addQuery}
          onChange={(e) => setAddQuery(e.target.value)}
          placeholder="Search by symbol, company or sector…"
          leftIcon={<Search className="h-3.5 w-3.5" />}
          data-autofocus
          aria-label="Search instruments"
        />
        <div className="mt-2 max-h-[46vh] space-y-1 overflow-y-auto">
          {addResults.map((r) => {
            const a = getAsset(r.id)!;
            const alreadyIn = active?.items.some((i) => i.symbol === r.id);
            return (
              <button
                key={r.id}
                type="button"
                disabled={alreadyIn}
                onClick={() => {
                  if (!active) return;
                  addToWatchlist(active.id, r.id);
                  toast({ title: `${r.id} added to ${active.name}`, variant: 'success' });
                }}
                className="flex w-full items-center gap-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2 text-left transition-colors hover:border-[var(--accent-border)] disabled:opacity-40"
              >
                <span className="text-[13px]" aria-hidden>{COUNTRY_FLAGS[a.country]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                  <span className="block truncate text-[10.5px] text-[var(--text-tertiary)]">{a.name} · {a.exchange}</span>
                </span>
                <Badge tone="outline" className="shrink-0">{a.type}</Badge>
                {alreadyIn ? (
                  <Badge tone="up" className="shrink-0">Added</Badge>
                ) : (
                  <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
                )}
              </button>
            );
          })}
          {!addResults.length && addQuery && (
            <p className="py-6 text-center text-[12px] text-[var(--text-tertiary)]">No instruments match &ldquo;{addQuery}&rdquo;.</p>
          )}
          {!addQuery && (
            <p className="py-6 text-center text-[12px] text-[var(--text-tertiary)]">
              Start typing to search — try AAPL, RELIANCE, Bitcoin or Gold.
            </p>
          )}
        </div>
      </Modal>

      {/* Create list */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create watchlist"
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button size="sm" variant="primary" onClick={handleCreate} disabled={!newName.trim()}>Create</Button>
          </>
        }
      >
        <Input label="List name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleCreate()} placeholder="e.g. Semiconductors" data-autofocus />
      </Modal>

      {/* Rename */}
      <Modal
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename watchlist"
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setRenameOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                if (active && newName.trim()) {
                  renameWatchlist(active.id, newName.trim());
                  toast({ title: 'Watchlist renamed', variant: 'success' });
                }
                setRenameOpen(false);
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <Input label="List name" value={newName} onChange={(e) => setNewName(e.target.value)} data-autofocus />
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          if (!active) return;
          deleteWatchlist(active.id);
          setActiveId(null);
          toast({ title: 'Watchlist deleted', variant: 'info' });
        }}
        title="Delete watchlist?"
        description={`"${active?.name}" and its ${active?.items.length ?? 0} instruments will be removed. This cannot be undone.`}
        confirmLabel="Delete list"
        destructive
      />

      {/* Edit item */}
      <Modal
        open={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title={`${editItem?.symbol} — notes and target`}
        size="sm"
        footer={<Button size="sm" variant="primary" onClick={() => setEditItem(null)}>Done</Button>}
      >
        {editItem && active && (
          <div className="space-y-3">
            <Input
              label="Target price"
              type="number"
              step="any"
              defaultValue={editItem.targetPrice ?? ''}
              onChange={(e) =>
                updateItem(active.id, editItem.symbol, {
                  targetPrice: e.target.value ? Number(e.target.value) : null,
                })
              }
              hint="Shown alongside the live price with implied upside."
              data-autofocus
            />
            <Input
              label="Note"
              defaultValue={editItem.note ?? ''}
              onChange={(e) => updateItem(active.id, editItem.symbol, { note: e.target.value || null })}
              placeholder="Thesis, catalyst or level to watch"
            />
            <p className="text-[10.5px] text-[var(--text-tertiary)]">
              Added {formatDate(editItem.addedAt)}
              {editItem.addedPrice ? ` at ${formatPrice(editItem.addedPrice, getAsset(editItem.symbol)?.currency ?? 'USD')}` : ''}.
            </p>
          </div>
        )}
      </Modal>

      {alertSymbol && (
        <CreateAlertModal
          open
          onClose={() => setAlertSymbol(null)}
          symbol={alertSymbol}
          price={quoteMap.get(alertSymbol)?.price ?? 0}
          currency={quoteMap.get(alertSymbol)?.currency ?? 'USD'}
          onCreate={(input) => {
            createAlert(input);
            toast({ title: 'Alert created', variant: 'success', action: { label: 'Manage alerts', href: '/alerts' } });
          }}
        />
      )}
    </>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[var(--text-tertiary)]">{label}</span>
      <span className={cn('num font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </span>
    </div>
  );
}
