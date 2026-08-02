'use client';

/**
 * Commodities terminal — precious and industrial metals, energy and
 * agriculture, with historical performance across timeframes.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Fuel, Gem, Wheat } from 'lucide-react';
import type { Timeframe } from '@/types/market';
import { getAssetsByType } from '@/lib/market/universe';
import { getSeries, performanceOver } from '@/lib/market/series';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Tabs } from '@/components/ui/Tabs';
import { DataTable } from '@/components/ui/DataTable';
import { PriceChart } from '@/components/charts/PriceChart';
import { ChangePill } from '@/components/market/PriceChange';
import { Sparkline } from '@/components/charts/Sparkline';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatNumber, formatPercent, formatPrice } from '@/lib/utils/format';

const GROUPS = [
  { id: 'all', label: 'All', match: () => true, icon: <Fuel className="h-3 w-3" /> },
  { id: 'metals', label: 'Metals', match: (i: string) => i.includes('Metals'), icon: <Gem className="h-3 w-3" /> },
  { id: 'energy', label: 'Energy', match: (i: string) => i === 'Energy', icon: <Fuel className="h-3 w-3" /> },
  { id: 'agri', label: 'Agriculture', match: (i: string) => i === 'Agriculture', icon: <Wheat className="h-3 w-3" /> },
];

const TIMEFRAMES: Timeframe[] = ['1M', '3M', '6M', 'YTD', '1Y', '5Y'];

export default function CommoditiesPage() {
  const assets = useMemo(() => getAssetsByType('commodity'), []);
  const symbols = useMemo(() => assets.map((a) => a.symbol), [assets]);
  const quotes = useLiveQuotes(symbols);

  const [group, setGroup] = useState('all');
  const [selected, setSelected] = useState('XAUUSD');
  const [timeframe, setTimeframe] = useState<Timeframe>('1Y');

  const filtered = useMemo(() => {
    const g = GROUPS.find((x) => x.id === group)!;
    const allowed = new Set(assets.filter((a) => g.match(a.industry)).map((a) => a.symbol));
    return quotes.filter((q) => allowed.has(q.symbol));
  }, [group, quotes, assets]);

  const candles = useMemo(() => getSeries(selected, timeframe), [selected, timeframe]);
  const selectedQuote = quotes.find((q) => q.symbol === selected);
  const selectedAsset = assets.find((a) => a.symbol === selected);

  const performance = useMemo(
    () =>
      filtered.map((q) => ({
        symbol: q.symbol,
        name: q.name,
        price: q.price,
        changePercent: q.changePercent,
        perf1m: performanceOver(q.symbol, '1M'),
        perf3m: performanceOver(q.symbol, '3M'),
        perf6m: performanceOver(q.symbol, '6M'),
        perfYtd: performanceOver(q.symbol, 'YTD'),
        perf1y: performanceOver(q.symbol, '1Y'),
        volume: q.volume,
        high52: q.weekHigh52,
        low52: q.weekLow52,
      })),
    [filtered],
  );

  return (
    <>
      <PageHeader
        eyebrow="Markets"
        title="Commodities"
        description="Precious and industrial metals, energy and agricultural futures with historical performance across timeframes."
        actions={
          <Tabs
            variant="segmented"
            size="sm"
            layoutId="commodity-group"
            active={group}
            onChange={setGroup}
            items={GROUPS.map((g) => ({ id: g.id, label: g.label, icon: g.icon }))}
          />
        }
      />

      <div className="space-y-3 p-3 sm:p-4">
        {/* Price tiles */}
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {quotes.slice(0, 6).map((q) => (
            <button
              key={q.symbol}
              type="button"
              onClick={() => setSelected(q.symbol)}
              className={cn(
                'panel px-3 py-2.5 text-left transition-colors',
                selected === q.symbol ? 'border-[var(--accent-border)]' : 'hover:border-[var(--border-strong)]',
              )}
            >
              <p className="label-xs truncate">{q.name}</p>
              <p className="num mt-1 text-[15px] font-bold text-[var(--text-primary)]">{formatPrice(q.price, 'USD')}</p>
              <div className="mt-1">
                <ChangePill value={q.changePercent} size="xs" />
              </div>
            </button>
          ))}
        </div>

        <div className="grid gap-3 xl:grid-cols-3">
          <Panel
            className="xl:col-span-2"
            title={`${selectedAsset?.name ?? selected}`}
            subtitle={selectedQuote ? `${selectedAsset?.exchange} · ${formatPrice(selectedQuote.price, 'USD')} · ${formatPercent(selectedQuote.changePercent)}` : undefined}
            icon={<Fuel className="h-3.5 w-3.5" />}
            actions={
              <Tabs
                variant="segmented"
                size="sm"
                layoutId="commodity-tf"
                active={timeframe}
                onChange={(v) => setTimeframe(v as Timeframe)}
                items={TIMEFRAMES.map((t) => ({ id: t, label: t }))}
              />
            }
            flush
          >
            <div className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] px-2 py-1.5">
              {symbols.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSelected(s)}
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors',
                    selected === s ? 'bg-[var(--accent)] text-[#12141a]' : 'text-[var(--text-tertiary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
            <PriceChart candles={candles} type="candlestick" symbol={selected} height={320} indicators={{ volume: true, sma50: true, sma200: true }} />
          </Panel>

          <Panel title="Contract Detail" subtitle={selectedAsset?.industry}>
            {selectedAsset && selectedQuote && (
              <div className="space-y-2.5">
                <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">{selectedAsset.description}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Detail label="Exchange" value={selectedAsset.exchange} />
                  <Detail label="Currency" value={selectedAsset.currency} />
                  <Detail label="Day High" value={formatPrice(selectedQuote.dayHigh, 'USD')} tone="up" />
                  <Detail label="Day Low" value={formatPrice(selectedQuote.dayLow, 'USD')} tone="down" />
                  <Detail label="52W High" value={formatPrice(selectedQuote.weekHigh52, 'USD')} />
                  <Detail label="52W Low" value={formatPrice(selectedQuote.weekLow52, 'USD')} />
                  <Detail label="Volume" value={formatCompact(selectedQuote.volume)} />
                  <Detail label="Avg Volume" value={formatCompact(selectedQuote.avgVolume)} />
                </div>
                <div>
                  <p className="label-xs mb-1.5">Trailing Performance</p>
                  {TIMEFRAMES.map((tf) => {
                    const v = performanceOver(selected, tf);
                    return (
                      <div key={tf} className="mb-1 flex items-center gap-2">
                        <span className="w-8 shrink-0 text-[10.5px] text-[var(--text-tertiary)]">{tf}</span>
                        <span className="relative h-1.5 flex-1 rounded-full bg-[var(--bg-elevated)]">
                          <span
                            className={cn('absolute top-0 h-full rounded-full', v >= 0 ? 'bg-[var(--up)]' : 'bg-[var(--down)]')}
                            style={{ width: `${Math.min(50, Math.abs(v) / 2)}%`, left: v >= 0 ? '50%' : `${50 - Math.min(50, Math.abs(v) / 2)}%` }}
                          />
                          <span className="absolute left-1/2 top-0 h-full w-px bg-[var(--border-strong)]" />
                        </span>
                        <span className={cn('num w-14 shrink-0 text-right text-[10.5px] font-semibold', v >= 0 ? 'text-up' : 'text-down')}>
                          {formatPercent(v)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Commodity Performance" subtitle={`${performance.length} contracts`} flush>
          <DataTable
            data={performance}
            rowKey={(r) => r.symbol}
            onRowClick={(r) => setSelected(r.symbol)}
            defaultSort={{ key: 'perf1y', dir: 'desc' }}
            columns={[
              {
                key: 'symbol',
                header: 'Contract',
                accessor: (r) => r.symbol,
                width: '160px',
                sticky: true,
                cell: (r) => (
                  <Link href={`/markets/${r.symbol}`} onClick={(e) => e.stopPropagation()} className="block">
                    <span className="block font-semibold text-[var(--text-primary)]">{r.symbol}</span>
                    <span className="block truncate text-[10px] text-[var(--text-tertiary)]">{r.name}</span>
                  </Link>
                ),
              },
              { key: 'price', header: 'Price', align: 'right', accessor: (r) => r.price, cell: (r) => <span className="num">{formatPrice(r.price, 'USD')}</span> },
              { key: 'changePercent', header: 'Day', align: 'right', accessor: (r) => r.changePercent, cell: (r) => <ChangePill value={r.changePercent} size="xs" /> },
              { key: 'perf1m', header: '1M', align: 'right', accessor: (r) => r.perf1m, hideBelow: 'sm', cell: (r) => <ChangePill value={r.perf1m} size="xs" /> },
              { key: 'perf3m', header: '3M', align: 'right', accessor: (r) => r.perf3m, hideBelow: 'md', cell: (r) => <ChangePill value={r.perf3m} size="xs" /> },
              { key: 'perf6m', header: '6M', align: 'right', accessor: (r) => r.perf6m, hideBelow: 'lg', cell: (r) => <ChangePill value={r.perf6m} size="xs" /> },
              { key: 'perfYtd', header: 'YTD', align: 'right', accessor: (r) => r.perfYtd, hideBelow: 'lg', cell: (r) => <ChangePill value={r.perfYtd} size="xs" /> },
              { key: 'perf1y', header: '1Y', align: 'right', accessor: (r) => r.perf1y, cell: (r) => <ChangePill value={r.perf1y} size="xs" /> },
              { key: 'high52', header: '52W High', align: 'right', accessor: (r) => r.high52, hideBelow: 'xl', cell: (r) => <span className="num">{formatNumber(r.high52, 2)}</span> },
              { key: 'low52', header: '52W Low', align: 'right', accessor: (r) => r.low52, hideBelow: 'xl', cell: (r) => <span className="num">{formatNumber(r.low52, 2)}</span> },
              {
                key: 'spark',
                header: '3M',
                align: 'right',
                sortable: false,
                width: '80px',
                hideBelow: 'md',
                cell: (r) => (
                  <span className="flex justify-end">
                    <Sparkline data={getSeries(r.symbol, '3M')} width={64} height={18} />
                  </span>
                ),
              },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}

function Detail({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5">
      <p className="label-xs">{label}</p>
      <p className={cn('num mt-0.5 text-[12px] font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>{value}</p>
    </div>
  );
}
