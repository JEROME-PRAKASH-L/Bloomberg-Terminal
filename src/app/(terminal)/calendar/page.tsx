'use client';

/**
 * Economic calendar — macro releases and corporate earnings on one timeline,
 * filterable by country, importance, event type and date range.
 */

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CalendarDays, Download, Filter, Search, Info } from 'lucide-react';
import type { CountryCode, EconomicEvent, EventImportance, EconomicEventType } from '@/types/market';
import { EVENT_TYPES, groupEventsByDate, queryEvents, upcomingHighImpact } from '@/lib/market/calendar';
import { COUNTRY_FLAGS, COUNTRY_NAMES } from '@/lib/market/universe';
import { lastTradingDay } from '@/lib/market/series';
import { useUiStore } from '@/lib/store/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { formatDate } from '@/lib/utils/format';

const MS_DAY = 86_400_000;

const IMPORTANCE_TONE: Record<EventImportance, 'danger' | 'warning' | 'outline'> = {
  high: 'danger',
  medium: 'warning',
  low: 'outline',
};

const COUNTRIES: CountryCode[] = ['US', 'IN', 'EU', 'GB', 'JP', 'CN', 'DE'];

export default function CalendarPage() {
  return (
    <Suspense fallback={<div className="p-4 text-[12px] text-[var(--text-tertiary)]">Loading calendar…</div>}>
      <CalendarContent />
    </Suspense>
  );
}

function CalendarContent() {
  const params = useSearchParams();
  const toast = useUiStore((s) => s.toast);
  const today = useMemo(() => new Date(lastTradingDay() * MS_DAY).toISOString().slice(0, 10), []);

  const [countries, setCountries] = useState<CountryCode[]>([]);
  const [importance, setImportance] = useState<EventImportance[]>([]);
  const [types, setTypes] = useState<EconomicEventType[]>([]);
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<'week' | 'month' | 'past' | 'all'>('month');
  const [detail, setDetail] = useState<EconomicEvent | null>(null);

  const { from, to } = useMemo(() => {
    const day = lastTradingDay();
    const iso = (d: number) => new Date(d * MS_DAY).toISOString().slice(0, 10);
    switch (range) {
      case 'week':
        return { from: iso(day), to: iso(day + 7) };
      case 'month':
        return { from: iso(day), to: iso(day + 31) };
      case 'past':
        return { from: iso(day - 31), to: iso(day) };
      default:
        return { from: undefined, to: undefined };
    }
  }, [range]);

  const events = useMemo(
    () =>
      queryEvents({
        countries: countries.length ? countries : undefined,
        importance: importance.length ? importance : undefined,
        types: types.length ? types : undefined,
        query: query || undefined,
        from,
        to,
      }),
    [countries, importance, types, query, from, to],
  );

  const grouped = useMemo(() => groupEventsByDate(events), [events]);
  const highImpact = useMemo(() => upcomingHighImpact(6), []);

  // Deep link support: /calendar?event=<id>
  const deepLinked = params.get('event');
  useMemo(() => {
    if (!deepLinked) return;
    const match = events.find((e) => e.id === deepLinked);
    if (match) setDetail(match);
  }, [deepLinked, events]);

  function toggle<T>(list: T[], setList: (v: T[]) => void, value: T) {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  function exportEvents() {
    const csv = toCsv(events, [
      { key: 'date', label: 'Date', value: (e) => e.date },
      { key: 'time', label: 'Time (UTC)', value: (e) => e.time },
      { key: 'country', label: 'Country', value: (e) => e.country },
      { key: 'name', label: 'Event', value: (e) => e.name },
      { key: 'type', label: 'Type', value: (e) => e.type },
      { key: 'importance', label: 'Importance', value: (e) => e.importance },
      { key: 'previous', label: 'Previous', value: (e) => e.previous ?? '' },
      { key: 'forecast', label: 'Forecast', value: (e) => e.forecast ?? '' },
      { key: 'actual', label: 'Actual', value: (e) => e.actual ?? '' },
    ]);
    downloadCsv(exportFilename('economic-calendar', 'csv'), csv);
    toast({ title: `${events.length} events exported`, variant: 'success' });
  }

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Economic Calendar"
        description="Macro releases and corporate earnings on a single timeline, with previous, forecast and actual values."
        actions={
          <>
            <Button size="md" variant="secondary" onClick={exportEvents} disabled={!events.length} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export CSV
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events…"
            sizeVariant="sm"
            leftIcon={<Search className="h-3 w-3" />}
            className="max-w-[200px]"
            aria-label="Search events"
          />

          <div className="flex gap-1">
            {(['week', 'month', 'past', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={cn(
                  'rounded border px-2 py-0.5 text-[10.5px] font-medium capitalize transition-colors',
                  range === r
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                )}
              >
                {r === 'week' ? 'Next 7 days' : r === 'month' ? 'Next 31 days' : r === 'past' ? 'Past 31 days' : 'All'}
              </button>
            ))}
          </div>

          <span className="h-3.5 w-px bg-[var(--border-default)]" />

          <div className="flex gap-1">
            {(['high', 'medium', 'low'] as EventImportance[]).map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => toggle(importance, setImportance, i)}
                aria-pressed={importance.includes(i)}
                className={cn(
                  'rounded border px-2 py-0.5 text-[10.5px] font-medium capitalize transition-colors',
                  importance.includes(i)
                    ? i === 'high'
                      ? 'border-[color-mix(in_srgb,var(--down)_45%,transparent)] bg-down-soft text-down'
                      : i === 'medium'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                )}
              >
                {i}
              </button>
            ))}
          </div>

          <span className="h-3.5 w-px bg-[var(--border-default)]" />

          <div className="flex flex-wrap gap-1">
            {COUNTRIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggle(countries, setCountries, c)}
                aria-pressed={countries.includes(c)}
                title={COUNTRY_NAMES[c]}
                className={cn(
                  'rounded border px-1.5 py-0.5 text-[10.5px] transition-colors',
                  countries.includes(c)
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                )}
              >
                {COUNTRY_FLAGS[c]} {c}
              </button>
            ))}
          </div>
        </div>
      </PageHeader>

      <div className="grid gap-3 p-3 sm:p-4 xl:grid-cols-[1fr_280px]">
        <div className="space-y-3">
          {/* Event type filter */}
          <div className="flex flex-wrap gap-1.5">
            {EVENT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => toggle(types, setTypes, t)}
                aria-pressed={types.includes(t)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                  types.includes(t)
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {!grouped.length ? (
            <Panel>
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title="No events in this range"
                description="Widen the date range or clear a filter to see more releases."
              />
            </Panel>
          ) : (
            grouped.map((day) => (
              <Panel
                key={day.date}
                title={formatDate(day.date)}
                subtitle={`${day.events.length} event${day.events.length === 1 ? '' : 's'}`}
                icon={<CalendarDays className="h-3.5 w-3.5" />}
                actions={
                  day.date === today ? <Badge tone="accent">Today</Badge> : day.date > today ? <Badge tone="outline">Upcoming</Badge> : <Badge tone="neutral">Past</Badge>
                }
                flush
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-[11.5px]">
                    <thead className="bg-[var(--bg-panel-2)]">
                      <tr className="border-b border-[var(--border-subtle)]">
                        <th className="label-xs px-2 py-1 text-left">Time</th>
                        <th className="label-xs px-2 py-1 text-left">Country</th>
                        <th className="label-xs px-2 py-1 text-left">Event</th>
                        <th className="label-xs px-2 py-1 text-center">Impact</th>
                        <th className="label-xs px-2 py-1 text-right">Previous</th>
                        <th className="label-xs px-2 py-1 text-right">Forecast</th>
                        <th className="label-xs px-2 py-1 text-right">Actual</th>
                      </tr>
                    </thead>
                    <tbody>
                      {day.events.map((e) => (
                        <tr
                          key={e.id}
                          onClick={() => setDetail(e)}
                          className="cursor-pointer border-b border-[var(--border-subtle)] transition-colors last:border-0 hover:bg-[var(--bg-hover)]"
                        >
                          <td className="num px-2 py-1.5 text-[var(--text-tertiary)]">{e.time}</td>
                          <td className="px-2 py-1.5">
                            <span title={COUNTRY_NAMES[e.country]}>
                              {COUNTRY_FLAGS[e.country]} <span className="text-[var(--text-tertiary)]">{e.country}</span>
                            </span>
                          </td>
                          <td className="px-2 py-1.5">
                            <span className="block max-w-[300px] truncate font-medium text-[var(--text-primary)]">{e.name}</span>
                            <span className="text-[9.5px] text-[var(--text-tertiary)]">{e.type}</span>
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <Badge tone={IMPORTANCE_TONE[e.importance]}>{e.importance}</Badge>
                          </td>
                          <td className="num px-2 py-1.5 text-right text-[var(--text-tertiary)]">{e.previous ?? '—'}</td>
                          <td className="num px-2 py-1.5 text-right text-[var(--text-secondary)]">{e.forecast ?? '—'}</td>
                          <td
                            className={cn(
                              'num px-2 py-1.5 text-right font-semibold',
                              e.impact === 'positive' ? 'text-up' : e.impact === 'negative' ? 'text-down' : 'text-[var(--text-primary)]',
                            )}
                          >
                            {e.actual ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            ))
          )}
        </div>

        <aside className="space-y-3">
          <Panel title="Next High-Impact Events" icon={<Filter className="h-3.5 w-3.5" />} bodyClassName="p-0">
            {highImpact.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setDetail(e)}
                className="block w-full border-b border-[var(--border-subtle)] p-2.5 text-left last:border-0 transition-colors hover:bg-[var(--bg-hover)]"
              >
                <div className="flex items-center gap-1.5">
                  <span>{COUNTRY_FLAGS[e.country]}</span>
                  <Badge tone="danger" className="px-1 py-0 text-[8.5px]">High</Badge>
                  <span className="ml-auto text-[9.5px] text-[var(--text-tertiary)]">
                    {formatDate(e.date)} {e.time}
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] font-medium leading-snug text-[var(--text-primary)]">{e.name}</p>
                {e.forecast && (
                  <p className="mt-0.5 text-[9.5px] text-[var(--text-tertiary)]">
                    Forecast {e.forecast} · previous {e.previous}
                  </p>
                )}
              </button>
            ))}
          </Panel>

          <Panel title="How to read this" icon={<Info className="h-3.5 w-3.5" />}>
            <ul className="space-y-2 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
              <li>
                <span className="font-semibold text-[var(--text-secondary)]">High impact</span> releases —
                policy decisions, inflation and employment data — move the rates curve and through it every
                other asset class.
              </li>
              <li>
                <span className="font-semibold text-[var(--text-secondary)]">Actual versus forecast</span> is
                what matters. Markets price the forecast in advance, so the surprise drives the reaction.
              </li>
              <li>
                For inflation and unemployment, a lower-than-forecast print is generally read as{' '}
                <span className="text-up">positive</span> for risk assets; for growth and employment data the
                relationship inverts.
              </li>
            </ul>
          </Panel>
        </aside>
      </div>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name}
        description={detail ? `${COUNTRY_NAMES[detail.country]} · ${detail.type}` : undefined}
        size="md"
      >
        {detail && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <DetailTile label="Previous" value={detail.previous ?? '—'} />
              <DetailTile label="Forecast" value={detail.forecast ?? '—'} />
              <DetailTile
                label="Actual"
                value={detail.actual ?? 'Pending'}
                tone={detail.impact === 'positive' ? 'up' : detail.impact === 'negative' ? 'down' : undefined}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <DetailTile label="Date" value={formatDate(detail.date)} />
              <DetailTile label="Time (UTC)" value={detail.time} />
              <DetailTile label="Importance" value={detail.importance.toUpperCase()} tone={detail.importance === 'high' ? 'down' : undefined} />
            </div>

            <div>
              <p className="label-xs mb-1">About this release</p>
              <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">{detail.description}</p>
            </div>

            {detail.type === 'Earnings' && (
              <Link
                href={`/markets/${detail.id.replace('ev-earn-', '').split('-')[0]}`}
                className="inline-block text-[12px] font-semibold text-[var(--accent)] hover:underline"
              >
                Open instrument detail →
              </Link>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

function DetailTile({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2">
      <p className="label-xs">{label}</p>
      <p className={cn('num mt-0.5 text-[14px] font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
    </div>
  );
}
