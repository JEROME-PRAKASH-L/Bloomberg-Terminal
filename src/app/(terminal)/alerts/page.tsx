'use client';

/**
 * Alerts and notification centre.
 *
 * Alerts are evaluated on every tick by the workspace store, so a triggered
 * alert here corresponds to a genuine threshold crossing on the tape.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import type { Alert, AlertType } from '@/types/app';
import { getAsset } from '@/lib/market/universe';
import { getQuote } from '@/lib/market/quotes';
import { search as runSearch } from '@/lib/market/search';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useAuthStore } from '@/lib/store/auth';
import { useUiStore } from '@/lib/store/ui';
import { useDebounced, useLiveQuotes, useMounted } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select, Toggle } from '@/components/ui/Input';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/lib/utils/cn';
import { formatDate, formatNumber, formatPrice, formatRelativeTime } from '@/lib/utils/format';

const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  price_above: 'Price rises above',
  price_below: 'Price falls below',
  percent_move: 'Percentage move exceeds',
  volume_above: 'Volume exceeds',
  news: 'News mention',
  earnings: 'Earnings announcement',
  technical: 'Technical signal',
  portfolio_pl: 'Portfolio profit or loss',
  economic_event: 'Economic event',
};

export default function AlertsPage() {
  const alerts = useWorkspaceStore((s) => s.alerts);
  const notifications = useWorkspaceStore((s) => s.notifications);
  const createAlert = useWorkspaceStore((s) => s.createAlert);
  const updateAlert = useWorkspaceStore((s) => s.updateAlert);
  const deleteAlert = useWorkspaceStore((s) => s.deleteAlert);
  const markAllRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const markRead = useWorkspaceStore((s) => s.markNotificationRead);
  const deleteNotification = useWorkspaceStore((s) => s.deleteNotification);
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const toast = useUiStore((s) => s.toast);
  const mounted = useMounted();

  const [tab, setTab] = useState('alerts');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'triggered' | 'paused'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Alert | null>(null);

  const symbols = useMemo(
    () => Array.from(new Set(alerts.map((a) => a.symbol).filter((s): s is string => Boolean(s)))),
    [alerts],
  );
  const quotes = useLiveQuotes(symbols);
  const quoteMap = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);

  const filtered = useMemo(
    () => (statusFilter === 'all' ? alerts : alerts.filter((a) => a.status === statusFilter)),
    [alerts, statusFilter],
  );

  const counts = useMemo(
    () => ({
      all: alerts.length,
      active: alerts.filter((a) => a.status === 'active').length,
      triggered: alerts.filter((a) => a.status === 'triggered').length,
      paused: alerts.filter((a) => a.status === 'paused').length,
    }),
    [alerts],
  );

  const unread = notifications.filter((n) => !n.read).length;
  const prefs = user?.notificationPreferences;

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Alerts & Notifications"
        description="Price, percentage, volume, technical, earnings and event alerts, evaluated continuously against the live tape."
        actions={
          <>
            {tab === 'notifications' && (
              <Button size="md" variant="secondary" onClick={markAllRead} disabled={!unread} leftIcon={<CheckCheck className="h-3.5 w-3.5" />}>
                Mark all read
              </Button>
            )}
            <Button size="md" variant="primary" onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Create alert
            </Button>
          </>
        }
      >
        <Tabs
          items={[
            { id: 'alerts', label: 'Alerts', count: alerts.length },
            { id: 'notifications', label: 'Notification Centre', count: unread },
            { id: 'preferences', label: 'Preferences' },
          ]}
          active={tab}
          onChange={setTab}
          layoutId="alerts-tabs"
        />
      </PageHeader>

      <div className="space-y-3 p-3 sm:p-4">
        {tab === 'alerts' && (
          <>
            <div className="grid gap-2 sm:grid-cols-4">
              <StatCard label="Total Alerts" value={counts.all} icon={<Bell className="h-3.5 w-3.5" />} onClick={() => setStatusFilter('all')} active={statusFilter === 'all'} />
              <StatCard label="Active" value={counts.active} tone="up" icon={<BellRing className="h-3.5 w-3.5" />} onClick={() => setStatusFilter('active')} active={statusFilter === 'active'} />
              <StatCard label="Triggered" value={counts.triggered} tone="warning" icon={<BellRing className="h-3.5 w-3.5" />} onClick={() => setStatusFilter('triggered')} active={statusFilter === 'triggered'} />
              <StatCard label="Paused" value={counts.paused} icon={<Pause className="h-3.5 w-3.5" />} onClick={() => setStatusFilter('paused')} active={statusFilter === 'paused'} />
            </div>

            <Panel title={`${filtered.length} alert${filtered.length === 1 ? '' : 's'}`} flush>
              {!filtered.length ? (
                <EmptyState
                  icon={<BellOff className="h-5 w-5" />}
                  title="No alerts here"
                  description="Create an alert to be notified when an instrument crosses a level, moves sharply or reports earnings."
                  action={
                    <Button variant="primary" onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                      Create your first alert
                    </Button>
                  }
                />
              ) : (
                <DataTable
                  data={filtered}
                  rowKey={(a) => a.id}
                  columns={[
                    {
                      key: 'status',
                      header: 'Status',
                      accessor: (a) => a.status,
                      width: '92px',
                      cell: (a) => (
                        <Badge tone={a.status === 'triggered' ? 'warning' : a.status === 'active' ? 'up' : 'outline'} dot>
                          {a.status}
                        </Badge>
                      ),
                    },
                    {
                      key: 'symbol',
                      header: 'Instrument',
                      accessor: (a) => a.symbol ?? '',
                      cell: (a) =>
                        a.symbol ? (
                          <Link href={`/markets/${a.symbol}`} className="block">
                            <span className="block font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">{a.symbol}</span>
                            <span className="block truncate text-[10px] text-[var(--text-tertiary)]">
                              {getAsset(a.symbol)?.name}
                            </span>
                          </Link>
                        ) : (
                          <span className="text-[var(--text-tertiary)]">Portfolio</span>
                        ),
                    },
                    {
                      key: 'condition',
                      header: 'Condition',
                      accessor: (a) => a.type,
                      cell: (a) => (
                        <span className="text-[var(--text-secondary)]">
                          {ALERT_TYPE_LABELS[a.type]}
                          {a.type === 'percent_move' && ` ${a.threshold}%`}
                        </span>
                      ),
                    },
                    {
                      key: 'threshold',
                      header: 'Threshold',
                      align: 'right',
                      accessor: (a) => a.threshold,
                      cell: (a) => {
                        const q = a.symbol ? quoteMap.get(a.symbol) : undefined;
                        if (a.type === 'earnings') return <span className="text-[var(--text-tertiary)]">—</span>;
                        if (a.type === 'volume_above') return <span className="num">{formatNumber(a.threshold, 0)}</span>;
                        if (a.type === 'percent_move' || a.type === 'technical') return <span className="num">{a.threshold}</span>;
                        return <span className="num font-semibold">{formatPrice(a.threshold, q?.currency ?? 'USD')}</span>;
                      },
                    },
                    {
                      key: 'current',
                      header: 'Current',
                      align: 'right',
                      accessor: (a) => (a.symbol ? (quoteMap.get(a.symbol)?.price ?? 0) : 0),
                      hideBelow: 'sm',
                      cell: (a) => {
                        const q = a.symbol ? quoteMap.get(a.symbol) : undefined;
                        if (!q) return <span className="text-[var(--text-tertiary)]">—</span>;
                        const distance =
                          a.type === 'price_above' || a.type === 'price_below'
                            ? ((q.price - a.threshold) / a.threshold) * 100
                            : null;
                        return (
                          <span className="flex flex-col items-end">
                            <span className="num text-[var(--text-primary)]">{formatPrice(q.price, q.currency)}</span>
                            {distance != null && (
                              <span className={cn('num text-[10px]', Math.abs(distance) < 2 ? 'text-[var(--accent)]' : 'text-[var(--text-tertiary)]')}>
                                {distance >= 0 ? '+' : ''}
                                {distance.toFixed(2)}% away
                              </span>
                            )}
                          </span>
                        );
                      },
                    },
                    { key: 'note', header: 'Note', accessor: (a) => a.note ?? '', hideBelow: 'lg', cell: (a) => <span className="block max-w-[220px] truncate text-[var(--text-tertiary)]">{a.note ?? '—'}</span> },
                    {
                      key: 'created',
                      header: 'Created',
                      accessor: (a) => a.createdAt,
                      hideBelow: 'xl',
                      cell: (a) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(a.createdAt)}</span>,
                    },
                    {
                      key: 'triggered',
                      header: 'Triggered',
                      accessor: (a) => a.triggeredAt ?? '',
                      hideBelow: 'lg',
                      cell: (a) => (
                        <span className="text-[10.5px] text-[var(--text-tertiary)]">
                          {a.triggeredAt && mounted ? formatRelativeTime(a.triggeredAt) : '—'}
                        </span>
                      ),
                    },
                    {
                      key: 'actions',
                      header: '',
                      width: '78px',
                      sortable: false,
                      cell: (a) => (
                        <span className="flex justify-end gap-0.5">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => {
                              updateAlert(a.id, { status: a.status === 'paused' ? 'active' : 'paused' });
                              toast({ title: a.status === 'paused' ? 'Alert resumed' : 'Alert paused', variant: 'info' });
                            }}
                            aria-label={a.status === 'paused' ? 'Resume alert' : 'Pause alert'}
                            title={a.status === 'paused' ? 'Resume' : 'Pause'}
                          >
                            {a.status === 'paused' ? <Play className="h-3 w-3" aria-hidden /> : <Pause className="h-3 w-3" aria-hidden />}
                          </Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => setDeleteTarget(a)} aria-label="Delete alert" className="text-[var(--down)]">
                            <Trash2 className="h-3 w-3" aria-hidden />
                          </Button>
                        </span>
                      ),
                    },
                  ]}
                />
              )}
            </Panel>
          </>
        )}

        {tab === 'notifications' && (
          <Panel title="Notification Centre" subtitle={`${unread} unread of ${notifications.length}`} bodyClassName="p-0">
            {!notifications.length ? (
              <EmptyState icon={<BellOff className="h-5 w-5" />} title="No notifications" description="Alerts, portfolio updates and completed reports appear here." />
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    'group flex gap-3 border-b border-[var(--border-subtle)] p-3 last:border-0 transition-colors hover:bg-[var(--bg-hover)]',
                    !n.read && 'bg-[var(--bg-panel-2)]',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1 h-2 w-2 shrink-0 rounded-full',
                      n.severity === 'critical' ? 'bg-[var(--down)]' : n.severity === 'warning' ? 'bg-amber-400' : n.severity === 'success' ? 'bg-[var(--up)]' : 'bg-sky-400',
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className={cn('text-[12.5px]', n.read ? 'text-[var(--text-secondary)]' : 'font-semibold text-[var(--text-primary)]')}>
                        {n.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-[var(--text-tertiary)]">
                        {mounted ? formatRelativeTime(n.createdAt) : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">{n.body}</p>
                    <div className="mt-1.5 flex items-center gap-3">
                      <Badge tone="outline" className="px-1 py-0 text-[8.5px]">{n.kind}</Badge>
                      {n.href && (
                        <Link href={n.href} onClick={() => markRead(n.id)} className="text-[10.5px] font-semibold text-[var(--accent)] hover:underline">
                          View
                        </Link>
                      )}
                      {!n.read && (
                        <button type="button" onClick={() => markRead(n.id)} className="text-[10.5px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
                          Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteNotification(n.id)}
                        className="ml-auto text-[10.5px] text-[var(--text-tertiary)] opacity-0 transition-opacity hover:text-[var(--down)] group-hover:opacity-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </Panel>
        )}

        {tab === 'preferences' && prefs && (
          <Panel title="Notification Preferences" icon={<Settings2 className="h-3.5 w-3.5" />} className="max-w-2xl">
            <div className="space-y-4">
              {(
                [
                  ['priceAlerts', 'Price alerts', 'Notify when an instrument crosses a price threshold you set.'],
                  ['newsAlerts', 'News alerts', 'Notify when significant news breaks on instruments you follow.'],
                  ['earningsAlerts', 'Earnings alerts', 'Notify ahead of results for instruments in your watchlists and portfolio.'],
                  ['portfolioAlerts', 'Portfolio alerts', 'Daily valuation summaries and material profit or loss moves.'],
                  ['economicEvents', 'Economic events', 'High-impact macro releases such as policy decisions and inflation prints.'],
                ] as const
              ).map(([key, label, description]) => (
                <Toggle
                  key={key}
                  label={label}
                  description={description}
                  checked={prefs[key]}
                  onChange={(v) => {
                    updateProfile({ notificationPreferences: { ...prefs, [key]: v } });
                    toast({ title: `${label} ${v ? 'enabled' : 'disabled'}`, variant: 'info' });
                  }}
                />
              ))}

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <p className="label-xs mb-3">Delivery channels</p>
                <div className="space-y-3">
                  <Toggle
                    label="In-app push"
                    description="Show a toast and add to the notification centre."
                    checked={prefs.push}
                    onChange={(v) => updateProfile({ notificationPreferences: { ...prefs, push: v } })}
                  />
                  <Toggle
                    label="Email"
                    description="Send a copy to your registered email address."
                    checked={prefs.email}
                    onChange={(v) => updateProfile({ notificationPreferences: { ...prefs, email: v } })}
                  />
                </div>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <Select
                  label="Digest frequency"
                  value={prefs.digestFrequency}
                  onChange={(e) =>
                    updateProfile({
                      notificationPreferences: { ...prefs, digestFrequency: e.target.value as typeof prefs.digestFrequency },
                    })
                  }
                  options={[
                    { value: 'realtime', label: 'Real time — as events occur' },
                    { value: 'hourly', label: 'Hourly summary' },
                    { value: 'daily', label: 'Daily digest' },
                    { value: 'off', label: 'Off' },
                  ]}
                  hint="Controls how often batched notifications are delivered."
                />
              </div>
            </div>
          </Panel>
        )}
      </div>

      <CreateAlertPanel
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(input) => {
          createAlert(input);
          toast({ title: 'Alert created', variant: 'success' });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteAlert(deleteTarget.id);
            toast({ title: 'Alert deleted', variant: 'info' });
          }
        }}
        title="Delete alert?"
        description={`The alert on ${deleteTarget?.symbol ?? 'your portfolio'} will be removed permanently.`}
        confirmLabel="Delete alert"
        destructive
      />
    </>
  );
}

function StatCard({
  label,
  value,
  tone,
  icon,
  onClick,
  active,
}: {
  label: string;
  value: number;
  tone?: 'up' | 'warning';
  icon: React.ReactNode;
  onClick: () => void;
  active: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'panel px-3 py-2.5 text-left transition-colors',
        active ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]' : 'hover:border-[var(--border-strong)]',
      )}
    >
      <span className="flex items-center gap-1.5 text-[var(--text-tertiary)]">
        {icon}
        <span className="label-xs">{label}</span>
      </span>
      <p className={cn('num mt-1 text-[20px] font-bold', tone === 'up' ? 'text-up' : tone === 'warning' ? 'text-amber-400' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
    </button>
  );
}

function CreateAlertPanel({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    symbol: string;
    type: AlertType;
    threshold: number;
    condition: string | null;
    note: string | null;
    repeat: boolean;
  }) => void;
}) {
  const [symbolQuery, setSymbolQuery] = useState('');
  const [symbol, setSymbol] = useState('');
  const [type, setType] = useState<AlertType>('price_above');
  const [threshold, setThreshold] = useState('');
  const [note, setNote] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState('');

  const debounced = useDebounced(symbolQuery, 130);
  const results = useMemo(
    () => (debounced && !symbol ? runSearch(debounced, { limit: 6, kinds: ['asset'], includeQuotes: false }) : []),
    [debounced, symbol],
  );

  const currentQuote = symbol ? getQuote(symbol) : null;

  function submit() {
    setError('');
    if (!symbol) return setError('Select an instrument.');
    const value = type === 'earnings' ? 0 : Number(threshold);
    if (type !== 'earnings' && (!Number.isFinite(value) || value <= 0)) {
      return setError('Enter a valid threshold.');
    }
    onCreate({
      symbol,
      type,
      threshold: value,
      condition: type === 'technical' ? 'rsi_overbought' : null,
      note: note.trim() || null,
      repeat,
    });
    setSymbol('');
    setSymbolQuery('');
    setThreshold('');
    setNote('');
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create alert"
      description="Alerts are checked on every price tick and raise a notification when the condition is met."
      size="md"
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" variant="primary" onClick={submit} leftIcon={<Bell className="h-3 w-3" />}>
            Create alert
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Input
            label="Instrument"
            value={symbolQuery}
            onChange={(e) => {
              setSymbolQuery(e.target.value);
              setSymbol('');
            }}
            placeholder="Search by symbol or company"
            leftIcon={<Search className="h-3.5 w-3.5" />}
            data-autofocus
          />
          {results.length > 0 && (
            <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-[var(--shadow-float)]">
              {results.map((r) => {
                const a = getAsset(r.id)!;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSymbol(r.id);
                      setSymbolQuery(r.id);
                      const q = getQuote(r.id);
                      setThreshold(String((q.price * 1.05).toFixed(2)));
                    }}
                    className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <span className="text-[12px] font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                    <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--text-tertiary)]">{a.name}</span>
                    <span className="num shrink-0 text-[11px] text-[var(--text-secondary)]">
                      {formatPrice(getQuote(a.symbol).price, a.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {currentQuote && (
          <p className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-1.5 text-[11.5px] text-[var(--text-secondary)]">
            {symbol} currently trading at{' '}
            <span className="num font-semibold text-[var(--text-primary)]">
              {formatPrice(currentQuote.price, currentQuote.currency)}
            </span>
          </p>
        )}

        <Select
          label="Alert type"
          value={type}
          onChange={(e) => setType(e.target.value as AlertType)}
          options={(Object.keys(ALERT_TYPE_LABELS) as AlertType[])
            .filter((t) => !['news', 'portfolio_pl', 'economic_event'].includes(t))
            .map((t) => ({ value: t, label: ALERT_TYPE_LABELS[t] }))}
        />

        {type !== 'earnings' && (
          <Input
            label={
              type === 'percent_move'
                ? 'Percentage threshold (%)'
                : type === 'volume_above'
                  ? 'Volume threshold'
                  : type === 'technical'
                    ? 'RSI level'
                    : `Price threshold (${currentQuote?.currency ?? 'USD'})`
            }
            type="number"
            step="any"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            placeholder="0.00"
          />
        )}

        <Input label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why does this level matter?" />

        <Toggle
          label="Repeat alert"
          description="Keep the alert active after it triggers instead of marking it complete."
          checked={repeat}
          onChange={setRepeat}
        />

        {error && <p className="text-[11.5px] text-[var(--down)]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
