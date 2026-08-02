'use client';

/**
 * The canonical instrument table.
 *
 * One component backs the market overview, watchlists, movers widgets, forex,
 * crypto and commodities pages — column visibility is the only thing that
 * varies. Prices are live and flash on tick.
 */

import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Star } from 'lucide-react';
import type { Quote } from '@/types/market';
import { COUNTRY_FLAGS } from '@/lib/market/universe';
import { getDailySeries } from '@/lib/market/series';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Sparkline } from '@/components/charts/Sparkline';
import { ChangePill } from './PriceChange';
import { AnimatedPrice } from './AnimatedNumber';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatMultiple, formatNumber, formatPercent, formatPrice } from '@/lib/utils/format';

export type QuoteColumnKey =
  | 'watch'
  | 'symbol'
  | 'name'
  | 'price'
  | 'change'
  | 'changePercent'
  | 'open'
  | 'previousClose'
  | 'dayHigh'
  | 'dayLow'
  | 'weekHigh52'
  | 'weekLow52'
  | 'volume'
  | 'avgVolume'
  | 'marketCap'
  | 'peRatio'
  | 'dividendYield'
  | 'beta'
  | 'eps'
  | 'sparkline'
  | 'exchange'
  | 'country';

export const DEFAULT_QUOTE_COLUMNS: QuoteColumnKey[] = [
  'symbol',
  'name',
  'price',
  'changePercent',
  'volume',
  'marketCap',
  'sparkline',
];

export function QuoteTable({
  symbols,
  columns = DEFAULT_QUOTE_COLUMNS,
  maxHeight,
  dense,
  loading,
  emptyTitle,
  emptyDescription,
  defaultSort,
  selectable,
  selected,
  onSelectionChange,
  className,
  footer,
  onRowClick,
  quotes: providedQuotes,
}: {
  symbols: string[];
  columns?: QuoteColumnKey[];
  maxHeight?: string;
  dense?: boolean;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  selectable?: boolean;
  selected?: Set<string>;
  onSelectionChange?: (next: Set<string>) => void;
  className?: string;
  footer?: ReactNode;
  onRowClick?: (q: Quote) => void;
  quotes?: Quote[];
}) {
  const router = useRouter();
  const liveQuotes = useLiveQuotes(providedQuotes ? [] : symbols);
  const quotes = providedQuotes ?? liveQuotes;

  const isWatched = useWorkspaceStore((s) => s.isWatched);
  const toggleWatch = useWorkspaceStore((s) => s.toggleWatch);
  // Subscribing to the watchlist array keeps star state reactive.
  useWorkspaceStore((s) => s.watchlists);

  const sparkData = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const q of quotes) {
      map.set(
        q.symbol,
        getDailySeries(q.symbol)
          .slice(-32)
          .map((c) => c.c),
      );
    }
    return map;
  }, [quotes]);

  const allColumns: Record<QuoteColumnKey, Column<Quote>> = {
    watch: {
      key: 'watch',
      header: '',
      width: '28px',
      sortable: false,
      cell: (q) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWatch(q.symbol);
          }}
          aria-label={isWatched(q.symbol) ? `Remove ${q.symbol} from watchlist` : `Add ${q.symbol} to watchlist`}
          className={cn(
            'rounded p-0.5 transition-colors',
            isWatched(q.symbol)
              ? 'text-[var(--accent)]'
              : 'text-[var(--text-tertiary)] hover:text-[var(--accent)]',
          )}
        >
          <Star className={cn('h-3 w-3', isWatched(q.symbol) && 'fill-current')} aria-hidden />
        </button>
      ),
    },
    symbol: {
      key: 'symbol',
      header: 'Symbol',
      accessor: (q) => q.symbol,
      width: '96px',
      sticky: true,
      cell: (q) => (
        <Link
          href={`/markets/${q.symbol}`}
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent)]"
        >
          <span className="text-[10px]" aria-hidden>{COUNTRY_FLAGS[q.country]}</span>
          <span className="truncate">{q.symbol}</span>
        </Link>
      ),
    },
    name: {
      key: 'name',
      header: 'Name',
      accessor: (q) => q.name,
      hideBelow: 'md',
      cell: (q) => (
        <span className="block max-w-[210px] truncate text-[var(--text-secondary)]" title={q.name}>
          {q.name}
        </span>
      ),
    },
    price: {
      key: 'price',
      header: 'Price',
      align: 'right',
      accessor: (q) => q.price,
      cell: (q) => <AnimatedPrice value={q.price} currency={q.currency} className="text-[var(--text-primary)]" />,
    },
    change: {
      key: 'change',
      header: 'Change',
      align: 'right',
      accessor: (q) => q.change,
      hideBelow: 'lg',
      cell: (q) => (
        <span className={cn('num', q.change >= 0 ? 'text-up' : 'text-down')}>
          {q.change >= 0 ? '+' : ''}
          {formatNumber(q.change, q.price >= 100 ? 2 : 4)}
        </span>
      ),
    },
    changePercent: {
      key: 'changePercent',
      header: 'Chg %',
      align: 'right',
      accessor: (q) => q.changePercent,
      width: '78px',
      cell: (q) => <ChangePill value={q.changePercent} />,
    },
    open: { key: 'open', header: 'Open', align: 'right', accessor: (q) => q.open, hideBelow: 'xl', cell: (q) => <span className="num">{formatPrice(q.open, q.currency)}</span> },
    previousClose: { key: 'previousClose', header: 'Prev Close', align: 'right', accessor: (q) => q.previousClose, hideBelow: 'xl', cell: (q) => <span className="num">{formatPrice(q.previousClose, q.currency)}</span> },
    dayHigh: { key: 'dayHigh', header: 'High', align: 'right', accessor: (q) => q.dayHigh, hideBelow: 'lg', cell: (q) => <span className="num text-up">{formatPrice(q.dayHigh, q.currency)}</span> },
    dayLow: { key: 'dayLow', header: 'Low', align: 'right', accessor: (q) => q.dayLow, hideBelow: 'lg', cell: (q) => <span className="num text-down">{formatPrice(q.dayLow, q.currency)}</span> },
    weekHigh52: { key: 'weekHigh52', header: '52W High', align: 'right', accessor: (q) => q.weekHigh52, hideBelow: 'xl', cell: (q) => <span className="num">{formatPrice(q.weekHigh52, q.currency)}</span> },
    weekLow52: { key: 'weekLow52', header: '52W Low', align: 'right', accessor: (q) => q.weekLow52, hideBelow: 'xl', cell: (q) => <span className="num">{formatPrice(q.weekLow52, q.currency)}</span> },
    volume: { key: 'volume', header: 'Volume', align: 'right', accessor: (q) => q.volume, hideBelow: 'sm', cell: (q) => <span className="num text-[var(--text-secondary)]">{formatCompact(q.volume)}</span> },
    avgVolume: { key: 'avgVolume', header: 'Avg Vol', align: 'right', accessor: (q) => q.avgVolume, hideBelow: 'xl', cell: (q) => <span className="num text-[var(--text-tertiary)]">{formatCompact(q.avgVolume)}</span> },
    marketCap: { key: 'marketCap', header: 'Mkt Cap', align: 'right', accessor: (q) => q.marketCap, hideBelow: 'lg', cell: (q) => <span className="num text-[var(--text-secondary)]">{q.marketCap > 0 ? formatCompact(q.marketCap, q.currency) : '—'}</span> },
    peRatio: { key: 'peRatio', header: 'P/E', align: 'right', accessor: (q) => q.peRatio ?? Number.MAX_SAFE_INTEGER, hideBelow: 'xl', cell: (q) => <span className="num">{q.peRatio ? formatMultiple(q.peRatio, 1) : '—'}</span> },
    dividendYield: { key: 'dividendYield', header: 'Div Yld', align: 'right', accessor: (q) => q.dividendYield, hideBelow: 'xl', cell: (q) => <span className="num">{q.dividendYield > 0 ? formatPercent(q.dividendYield, 2, false) : '—'}</span> },
    beta: { key: 'beta', header: 'Beta', align: 'right', accessor: (q) => q.beta, hideBelow: 'xl', cell: (q) => <span className="num">{formatNumber(q.beta, 2)}</span> },
    eps: { key: 'eps', header: 'EPS', align: 'right', accessor: (q) => q.eps ?? 0, hideBelow: 'xl', cell: (q) => <span className="num">{q.eps != null ? formatNumber(q.eps, 2) : '—'}</span> },
    sparkline: {
      key: 'sparkline',
      header: '30D',
      align: 'right',
      sortable: false,
      width: '80px',
      hideBelow: 'md',
      cell: (q) => (
        <span className="flex justify-end">
          <Sparkline data={sparkData.get(q.symbol) ?? []} width={64} height={18} />
        </span>
      ),
    },
    exchange: { key: 'exchange', header: 'Exchange', accessor: (q) => q.exchange, hideBelow: 'xl', cell: (q) => <span className="text-[var(--text-tertiary)]">{q.exchange}</span> },
    country: { key: 'country', header: 'Country', accessor: (q) => q.country, hideBelow: 'xl', cell: (q) => <span aria-hidden>{COUNTRY_FLAGS[q.country]} {q.country}</span> },
  };

  return (
    <DataTable
      className={className}
      data={quotes}
      columns={columns.map((c) => allColumns[c])}
      rowKey={(q) => q.symbol}
      onRowClick={(q) => (onRowClick ? onRowClick(q) : router.push(`/markets/${q.symbol}`))}
      maxHeight={maxHeight}
      dense={dense}
      loading={loading}
      emptyTitle={emptyTitle ?? 'No instruments'}
      emptyDescription={emptyDescription ?? 'Nothing matches the current selection.'}
      defaultSort={defaultSort}
      selectable={selectable}
      selected={selected}
      onSelectionChange={onSelectionChange}
      footer={footer}
    />
  );
}
