'use client';

/**
 * Cryptocurrency terminal — prices, market capitalisation, 24h turnover,
 * circulating supply, dominance and movers.
 */

import { useMemo, useState } from 'react';
import { Bitcoin, Coins, Layers, TrendingDown, TrendingUp } from 'lucide-react';
import { circulatingSupply, cryptoDominance, getQuotesByType, turnover24h } from '@/lib/market/quotes';
import { getAssetsByType } from '@/lib/market/universe';
import { getSeries } from '@/lib/market/series';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { PriceChart } from '@/components/charts/PriceChart';
import { ChangePill } from '@/components/market/PriceChange';
import { Sparkline, RatioBar } from '@/components/charts/Sparkline';
import { CHART_COLORS } from '@/components/portfolio/PortfolioCharts';
import Link from 'next/link';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatPercent, formatPrice } from '@/lib/utils/format';

export default function CryptoPage() {
  const symbols = useMemo(() => getAssetsByType('crypto').map((a) => a.symbol), []);
  const quotes = useLiveQuotes(symbols);
  const [selected, setSelected] = useState('BTC');
  const [timeframe, setTimeframe] = useState('3M');

  const dominance = useMemo(() => cryptoDominance(), []);
  const candles = useMemo(() => getSeries(selected, timeframe as '3M'), [selected, timeframe]);
  const selectedQuote = quotes.find((q) => q.symbol === selected);

  const totals = useMemo(() => {
    const cap = quotes.reduce((s, q) => s + q.marketCap, 0);
    const volume = quotes.reduce((s, q) => s + turnover24h(q.symbol), 0);
    const up = quotes.filter((q) => q.changePercent > 0).length;
    return { cap, volume, up, down: quotes.length - up };
  }, [quotes]);

  const gainers = useMemo(() => [...quotes].sort((a, b) => b.changePercent - a.changePercent).slice(0, 5), [quotes]);
  const losers = useMemo(() => [...quotes].sort((a, b) => a.changePercent - b.changePercent).slice(0, 5), [quotes]);

  const rows = useMemo(
    () =>
      quotes.map((q) => ({
        quote: q,
        supply: circulatingSupply(q.symbol),
        turnover: turnover24h(q.symbol),
        dominance: dominance.find((d) => d.symbol === q.symbol)?.dominance ?? 0,
      })),
    [quotes, dominance],
  );

  return (
    <>
      <PageHeader
        eyebrow="Markets"
        title="Cryptocurrency"
        description="Digital asset prices, capitalisation, turnover, circulating supply and market dominance."
      />

      <div className="space-y-3 p-3 sm:p-4">
        {/* Totals */}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Market Cap" value={formatCompact(totals.cap, 'USD')} icon={<Coins className="h-3.5 w-3.5" />} />
          <StatCard label="24h Turnover" value={formatCompact(totals.volume, 'USD')} icon={<Layers className="h-3.5 w-3.5" />} />
          <StatCard label="Advancing" value={String(totals.up)} tone="up" icon={<TrendingUp className="h-3.5 w-3.5" />} />
          <StatCard label="Declining" value={String(totals.down)} tone="down" icon={<TrendingDown className="h-3.5 w-3.5" />} />
        </div>

        <div className="grid gap-3 xl:grid-cols-3">
          <Panel
            className="xl:col-span-2"
            title={`${selected} — ${selectedQuote?.name ?? ''}`}
            subtitle={selectedQuote ? `${formatPrice(selectedQuote.price, 'USD')} · ${formatPercent(selectedQuote.changePercent)}` : undefined}
            icon={<Bitcoin className="h-3.5 w-3.5" />}
            actions={
              <Tabs
                variant="segmented"
                size="sm"
                layoutId="crypto-tf"
                active={timeframe}
                onChange={setTimeframe}
                items={['1M', '3M', '6M', '1Y', 'MAX'].map((t) => ({ id: t, label: t }))}
              />
            }
            flush
          >
            <div className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] px-2 py-1.5">
              {symbols.slice(0, 12).map((s) => (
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
            <PriceChart candles={candles} type="area" symbol={selected} height={300} indicators={{ volume: true, sma50: true, sma200: false }} />
          </Panel>

          <Panel title="Market Dominance" subtitle="Share of tracked digital-asset capitalisation">
            <RatioBar
              height={10}
              segments={dominance.slice(0, 6).map((d, i) => ({
                value: d.dominance,
                color: CHART_COLORS[i % CHART_COLORS.length],
                label: d.symbol,
              }))}
            />
            <ul className="mt-3 space-y-1.5">
              {dominance.slice(0, 8).map((d, i) => (
                <li key={d.symbol} className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                  <Link href={`/markets/${d.symbol}`} className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-[var(--text-primary)] hover:text-[var(--accent)]">
                    {d.symbol}
                  </Link>
                  <span className="num text-[11.5px] text-[var(--text-secondary)]">{d.dominance.toFixed(2)}%</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
              Rising dominance for the largest asset typically indicates capital consolidating defensively;
              falling dominance usually reflects rotation into higher-beta assets.
            </p>
          </Panel>
        </div>

        {/* Movers */}
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="Top Gainers (24h)" icon={<TrendingUp className="h-3.5 w-3.5" />} bodyClassName="p-0">
            {gainers.map((q) => (
              <MoverRow key={q.symbol} quote={q} />
            ))}
          </Panel>
          <Panel title="Top Losers (24h)" icon={<TrendingDown className="h-3.5 w-3.5" />} bodyClassName="p-0">
            {losers.map((q) => (
              <MoverRow key={q.symbol} quote={q} />
            ))}
          </Panel>
        </div>

        {/* Full table */}
        <Panel title="All Digital Assets" subtitle={`${rows.length} instruments`} flush>
          <DataTable
            data={rows}
            rowKey={(r) => r.quote.symbol}
            defaultSort={{ key: 'marketCap', dir: 'desc' }}
            columns={[
              {
                key: 'symbol',
                header: 'Asset',
                accessor: (r) => r.quote.symbol,
                width: '150px',
                sticky: true,
                cell: (r) => (
                  <Link href={`/markets/${r.quote.symbol}`} className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[9px] font-bold text-[var(--accent)]">
                      {r.quote.symbol.slice(0, 2)}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-[var(--text-primary)]">{r.quote.symbol}</span>
                      <span className="block truncate text-[10px] text-[var(--text-tertiary)]">{r.quote.name}</span>
                    </span>
                  </Link>
                ),
              },
              { key: 'price', header: 'Price', align: 'right', accessor: (r) => r.quote.price, cell: (r) => <span className="num">{formatPrice(r.quote.price, 'USD')}</span> },
              { key: 'changePercent', header: '24h', align: 'right', accessor: (r) => r.quote.changePercent, cell: (r) => <ChangePill value={r.quote.changePercent} /> },
              { key: 'marketCap', header: 'Market Cap', align: 'right', accessor: (r) => r.quote.marketCap, cell: (r) => <span className="num">{formatCompact(r.quote.marketCap, 'USD')}</span> },
              { key: 'turnover', header: '24h Volume', align: 'right', accessor: (r) => r.turnover, hideBelow: 'md', cell: (r) => <span className="num text-[var(--text-secondary)]">{formatCompact(r.turnover, 'USD')}</span> },
              { key: 'supply', header: 'Circulating Supply', align: 'right', accessor: (r) => r.supply, hideBelow: 'lg', cell: (r) => <span className="num text-[var(--text-secondary)]">{formatCompact(r.supply)}</span> },
              {
                key: 'dominance',
                header: 'Dominance',
                align: 'right',
                accessor: (r) => r.dominance,
                hideBelow: 'lg',
                cell: (r) => (
                  <span className="flex items-center justify-end gap-1.5">
                    <span className="h-1 w-10 rounded-full bg-[var(--bg-elevated)]">
                      <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, r.dominance)}%` }} />
                    </span>
                    <span className="num w-10 text-right">{r.dominance.toFixed(2)}%</span>
                  </span>
                ),
              },
              {
                key: 'spark',
                header: '30D',
                align: 'right',
                sortable: false,
                width: '80px',
                hideBelow: 'md',
                cell: (r) => (
                  <span className="flex justify-end">
                    <Sparkline data={getSeries(r.quote.symbol, '1M')} width={64} height={18} />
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

function StatCard({ label, value, tone, icon }: { label: string; value: string; tone?: 'up' | 'down'; icon: React.ReactNode }) {
  return (
    <div className="panel px-3 py-2.5">
      <span className="flex items-center gap-1.5 text-[var(--text-tertiary)]">
        {icon}
        <span className="label-xs">{label}</span>
      </span>
      <p className={cn('num mt-1 text-[17px] font-bold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>{value}</p>
    </div>
  );
}

function MoverRow({ quote }: { quote: { symbol: string; name: string; price: number; changePercent: number } }) {
  return (
    <Link
      href={`/markets/${quote.symbol}`}
      className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] p-2.5 last:border-0 transition-colors hover:bg-[var(--bg-hover)]"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[9.5px] font-bold text-[var(--accent)]">
        {quote.symbol.slice(0, 2)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-semibold text-[var(--text-primary)]">{quote.symbol}</span>
        <span className="block truncate text-[10px] text-[var(--text-tertiary)]">{quote.name}</span>
      </span>
      <span className="num text-[12px] text-[var(--text-secondary)]">{formatPrice(quote.price, 'USD')}</span>
      <ChangePill value={quote.changePercent} />
    </Link>
  );
}
