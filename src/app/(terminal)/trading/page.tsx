'use client';

/**
 * Paper trading simulator.
 *
 * Orders execute against the live simulated tape through the same fill engine
 * the workspace store uses for resting orders, so buying power, position
 * accounting and realised P&L all reconcile exactly.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  CandlestickChart,
  CircleDollarSign,
  Percent,
  RotateCcw,
  Search,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type { OrderKind, OrderSide } from '@/types/app';
import { getAsset, COUNTRY_FLAGS } from '@/lib/market/universe';
import { getQuote } from '@/lib/market/quotes';
import { priceInBase } from '@/lib/market/fx';
import { getSeries } from '@/lib/market/series';
import { search as runSearch } from '@/lib/market/search';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useDebounced, useLiveQuote, useLiveQuotes, useMounted } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/Modal';
import { PriceChart } from '@/components/charts/PriceChart';
import { ChangePill } from '@/components/market/PriceChange';
import { AnimatedPrice } from '@/components/market/AnimatedNumber';
import { cn } from '@/lib/utils/cn';
import { SIMULATION_BADGE } from '@/lib/constants';
import { formatDate, formatNumber, formatPercent, formatPrice, formatRelativeTime } from '@/lib/utils/format';

/** The simulator settles in a single currency; see the workspace store. */
const BASE_CURRENCY = 'USD';

export default function TradingPage() {
  const account = useWorkspaceStore((s) => s.paperAccount);
  const placeOrder = useWorkspaceStore((s) => s.placeOrder);
  const cancelOrder = useWorkspaceStore((s) => s.cancelOrder);
  const resetAccount = useWorkspaceStore((s) => s.resetPaperAccount);
  const toast = useUiStore((s) => s.toast);
  const mounted = useMounted();

  const [symbol, setSymbol] = useState('AAPL');
  const [symbolQuery, setSymbolQuery] = useState('');
  const [side, setSide] = useState<OrderSide>('buy');
  const [kind, setKind] = useState<OrderKind>('market');
  const [quantity, setQuantity] = useState('10');
  const [limitPrice, setLimitPrice] = useState('');
  const [stopPrice, setStopPrice] = useState('');
  const [tab, setTab] = useState('positions');
  const [resetOpen, setResetOpen] = useState(false);

  const liveQuote = useLiveQuote(symbol);
  const asset = getAsset(symbol)!;
  const candles = useMemo(() => getSeries(symbol, '3M'), [symbol]);

  // The account settles in USD, so a non-USD instrument is converted at the
  // prevailing cross rate before it touches buying power or position cost.
  const basePrice = priceInBase(symbol, liveQuote.price, BASE_CURRENCY);
  const needsConversion = asset.currency !== BASE_CURRENCY;

  const positionSymbols = useMemo(() => account?.positions.map((p) => p.symbol) ?? [], [account]);
  const positionQuotes = useLiveQuotes(positionSymbols);
  const quoteMap = useMemo(() => new Map(positionQuotes.map((q) => [q.symbol, q])), [positionQuotes]);

  const debounced = useDebounced(symbolQuery, 130);
  const results = useMemo(
    () => (debounced ? runSearch(debounced, { limit: 6, kinds: ['asset'], includeQuotes: false }) : []),
    [debounced],
  );

  const positions = useMemo(
    () =>
      (account?.positions ?? []).map((p) => {
        const q = quoteMap.get(p.symbol);
        const price = priceInBase(p.symbol, q?.price ?? getQuote(p.symbol).price, BASE_CURRENCY);
        const marketValue = p.quantity * price;
        const costBasis = p.quantity * p.avgPrice;
        return {
          ...p,
          name: getAsset(p.symbol)?.name ?? p.symbol,
          currency: BASE_CURRENCY,
          price,
          marketValue,
          costBasis,
          unrealizedPL: marketValue - costBasis,
          unrealizedPLPercent: costBasis > 0 ? ((marketValue - costBasis) / costBasis) * 100 : 0,
          dayChangePercent: q?.changePercent ?? 0,
        };
      }),
    [account, quoteMap],
  );

  const stats = useMemo(() => {
    if (!account) return null;
    const positionsValue = positions.reduce((s, p) => s + p.marketValue, 0);
    const equity = account.cash + positionsValue;
    const unrealized = positions.reduce((s, p) => s + p.unrealizedPL, 0);
    const realized = account.closedTrades.reduce((s, t) => s + t.realizedPL, 0);
    const totalReturn = ((equity - account.startingBalance) / account.startingBalance) * 100;

    const wins = account.closedTrades.filter((t) => t.realizedPL > 0);
    const losses = account.closedTrades.filter((t) => t.realizedPL <= 0);
    const winRate = account.closedTrades.length ? (wins.length / account.closedTrades.length) * 100 : 0;
    const avgWin = wins.length ? wins.reduce((s, t) => s + t.realizedPL, 0) / wins.length : 0;
    const avgLoss = losses.length ? losses.reduce((s, t) => s + t.realizedPL, 0) / losses.length : 0;
    const profitFactor =
      losses.length && avgLoss !== 0
        ? Math.abs(wins.reduce((s, t) => s + t.realizedPL, 0) / losses.reduce((s, t) => s + t.realizedPL, 0))
        : wins.length
          ? Infinity
          : 0;
    const bestTrade = [...account.closedTrades].sort((a, b) => b.realizedPL - a.realizedPL)[0] ?? null;
    const worstTrade = [...account.closedTrades].sort((a, b) => a.realizedPL - b.realizedPL)[0] ?? null;

    return {
      equity,
      positionsValue,
      unrealized,
      realized,
      totalReturn,
      winRate,
      avgWin,
      avgLoss,
      profitFactor,
      bestTrade,
      worstTrade,
      totalTrades: account.closedTrades.length,
      openOrders: account.orders.filter((o) => o.status === 'open').length,
    };
  }, [account, positions]);

  const estimatedCost = useMemo(() => {
    const qty = Number(quantity) || 0;
    const price = kind === 'limit' ? Number(limitPrice) || basePrice : kind === 'stop' ? Number(stopPrice) || basePrice : basePrice;
    const gross = qty * price;
    const fees = gross * 0.0005;
    return { gross, fees, total: side === 'buy' ? gross + fees : gross - fees, price };
  }, [quantity, kind, limitPrice, stopPrice, basePrice, side]);

  const currentPosition = account?.positions.find((p) => p.symbol === symbol);
  const buyingPower = account?.cash ?? 0;
  const canAfford = side === 'sell' || estimatedCost.total <= buyingPower;
  const hasShares = side === 'buy' || (currentPosition?.quantity ?? 0) >= (Number(quantity) || 0);

  function submitOrder() {
    const qty = Number(quantity);
    const result = placeOrder({
      symbol,
      side,
      kind,
      quantity: qty,
      limitPrice: kind === 'limit' ? Number(limitPrice) : null,
      stopPrice: kind === 'stop' ? Number(stopPrice) : null,
    });

    if (!result.ok) {
      toast({ title: 'Order rejected', description: result.error, variant: 'error' });
      return;
    }
    toast({
      title: kind === 'market' ? 'Order filled' : 'Order placed',
      description: `${side.toUpperCase()} ${qty} ${symbol}${kind === 'market' ? ` at ${formatPrice(basePrice, BASE_CURRENCY)}` : ''}`,
      variant: 'success',
    });
  }

  if (!account || !stats) {
    return (
      <>
        <PageHeader title="Paper Trading" description="Simulated order entry with virtual balances." />
        <EmptyState
          icon={<CandlestickChart className="h-5 w-5" />}
          title="No trading account"
          description="Create a paper-trading account to practise order entry with virtual money."
          action={<Button variant="primary" onClick={resetAccount}>Create account</Button>}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Paper Trading Simulator"
        description="Practise order entry and position management with virtual money against the live simulated tape."
        actions={
          <>
            <Badge tone="warning">{SIMULATION_BADGE}</Badge>
            <Button size="md" variant="ghost" onClick={() => setResetOpen(true)} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
              Reset account
            </Button>
          </>
        }
      />

      <div className="space-y-3 p-3 sm:p-4">
        {/* Account summary */}
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <StatTile icon={<Wallet className="h-3.5 w-3.5" />} label="Account Equity" value={formatPrice(stats.equity, 'USD')} sub={`Started at ${formatPrice(account.startingBalance, 'USD')}`} />
          <StatTile icon={<CircleDollarSign className="h-3.5 w-3.5" />} label="Buying Power" value={formatPrice(account.cash, 'USD')} sub={`${positions.length} open position${positions.length === 1 ? '' : 's'}`} />
          <StatTile
            icon={<Percent className="h-3.5 w-3.5" />}
            label="Total Return"
            value={formatPercent(stats.totalReturn)}
            tone={stats.totalReturn >= 0 ? 'up' : 'down'}
            sub={formatPrice(stats.equity - account.startingBalance, 'USD')}
          />
          <StatTile
            icon={<TrendingUp className="h-3.5 w-3.5" />}
            label="Unrealised P&L"
            value={formatPrice(stats.unrealized, 'USD')}
            tone={stats.unrealized >= 0 ? 'up' : 'down'}
          />
          <StatTile
            icon={<BarChart3 className="h-3.5 w-3.5" />}
            label="Realised P&L"
            value={formatPrice(stats.realized, 'USD')}
            tone={stats.realized >= 0 ? 'up' : 'down'}
            sub={`${stats.totalTrades} closed trades`}
          />
          <StatTile
            icon={<Target className="h-3.5 w-3.5" />}
            label="Win Rate"
            value={`${stats.winRate.toFixed(0)}%`}
            tone={stats.winRate >= 50 ? 'up' : 'down'}
            sub={stats.profitFactor === Infinity ? 'PF ∞' : `PF ${stats.profitFactor.toFixed(2)}`}
          />
        </div>

        <div className="grid gap-3 xl:grid-cols-[1fr_320px]">
          {/* Chart */}
          <Panel
            title={`${symbol} — ${asset.name}`}
            subtitle={`${asset.exchange} · ${formatPrice(liveQuote.price, asset.currency)} · ${formatPercent(liveQuote.changePercent)}`}
            icon={<CandlestickChart className="h-3.5 w-3.5" />}
            actions={
              <Link href={`/markets/${symbol}`} className="text-[10.5px] font-semibold text-[var(--accent)] hover:underline">
                Full detail →
              </Link>
            }
            flush
          >
            <PriceChart candles={candles} type="candlestick" symbol={symbol} currency={asset.currency} height={300} indicators={{ volume: true, sma50: true, sma200: false }} />
          </Panel>

          {/* Order ticket */}
          <Panel title="Order Ticket" icon={<Activity className="h-3.5 w-3.5" />}>
            <div className="space-y-3">
              <div className="relative">
                <Input
                  label="Instrument"
                  value={symbolQuery || symbol}
                  onChange={(e) => setSymbolQuery(e.target.value)}
                  onFocus={() => setSymbolQuery('')}
                  placeholder="Search…"
                  leftIcon={<Search className="h-3.5 w-3.5" />}
                />
                {results.length > 0 && (
                  <div className="absolute z-10 mt-1 max-h-44 w-full overflow-y-auto rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-[var(--shadow-float)]">
                    {results.map((r) => {
                      const a = getAsset(r.id)!;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSymbol(r.id);
                            setSymbolQuery('');
                            setLimitPrice(String(priceInBase(r.id, getQuote(r.id).price, BASE_CURRENCY).toFixed(2)));
                          }}
                          className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--bg-hover)]"
                        >
                          <span aria-hidden>{COUNTRY_FLAGS[a.country]}</span>
                          <span className="text-[12px] font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                          <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--text-tertiary)]">{a.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2 text-center">
                <p className="label-xs">Last traded price</p>
                <AnimatedPrice value={basePrice} currency={BASE_CURRENCY} className="text-[20px] font-bold" />
                <div className="mt-0.5 flex justify-center">
                  <ChangePill value={liveQuote.changePercent} />
                </div>
                {needsConversion && (
                  <p className="mt-1 text-[10px] text-[var(--text-tertiary)]">
                    {formatPrice(liveQuote.price, asset.currency)} converted at the prevailing {asset.currency}/{BASE_CURRENCY} rate
                  </p>
                )}
              </div>

              {/* Side */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSide('buy')}
                  className={cn(
                    'rounded border py-2 text-[13px] font-semibold transition-colors',
                    side === 'buy'
                      ? 'border-[var(--up)] bg-[var(--up)] text-[#06130d]'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--up)] hover:text-up',
                  )}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setSide('sell')}
                  className={cn(
                    'rounded border py-2 text-[13px] font-semibold transition-colors',
                    side === 'sell'
                      ? 'border-[var(--down)] bg-[var(--down)] text-white'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--down)] hover:text-down',
                  )}
                >
                  SELL
                </button>
              </div>

              <Select
                label="Order type"
                value={kind}
                onChange={(e) => setKind(e.target.value as OrderKind)}
                options={[
                  { value: 'market', label: 'Market — fill immediately' },
                  { value: 'limit', label: 'Limit — fill at price or better' },
                  { value: 'stop', label: 'Stop — trigger at price' },
                ]}
              />

              <Input label="Quantity" type="number" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} />

              {kind === 'limit' && (
                <Input
                  label={`Limit price (${BASE_CURRENCY})`}
                  type="number"
                  step="any"
                  value={limitPrice}
                  onChange={(e) => setLimitPrice(e.target.value)}
                  placeholder={basePrice.toFixed(2)}
                  hint={side === 'buy' ? 'Fills when the price falls to or below this level.' : 'Fills when the price rises to or above this level.'}
                />
              )}

              {kind === 'stop' && (
                <Input
                  label={`Stop price (${BASE_CURRENCY})`}
                  type="number"
                  step="any"
                  value={stopPrice}
                  onChange={(e) => setStopPrice(e.target.value)}
                  placeholder={basePrice.toFixed(2)}
                  hint={side === 'buy' ? 'Triggers when the price rises to this level.' : 'Triggers when the price falls to this level.'}
                />
              )}

              {/* Estimate */}
              <div className="space-y-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5 text-[11.5px]">
                <EstimateRow label="Estimated price" value={formatPrice(estimatedCost.price, BASE_CURRENCY)} />
                <EstimateRow label="Gross value" value={formatPrice(estimatedCost.gross, BASE_CURRENCY)} />
                <EstimateRow label="Brokerage (0.05%)" value={formatPrice(estimatedCost.fees, BASE_CURRENCY)} />
                <div className="mt-1 border-t border-[var(--border-subtle)] pt-1">
                  <EstimateRow
                    label={side === 'buy' ? 'Total cost' : 'Net proceeds'}
                    value={formatPrice(estimatedCost.total, BASE_CURRENCY)}
                    bold
                  />
                </div>
                <EstimateRow label="Buying power after" value={formatPrice(side === 'buy' ? buyingPower - estimatedCost.total : buyingPower + estimatedCost.total, 'USD')} />
                {currentPosition && (
                  <EstimateRow label="Current position" value={`${formatNumber(currentPosition.quantity, 4)} @ ${formatPrice(currentPosition.avgPrice, BASE_CURRENCY)}`} />
                )}
              </div>

              {!canAfford && (
                <p className="rounded border border-[color-mix(in_srgb,var(--down)_40%,transparent)] bg-down-soft px-2 py-1.5 text-[11px] text-down" role="alert">
                  Insufficient buying power for this order.
                </p>
              )}
              {!hasShares && (
                <p className="rounded border border-[color-mix(in_srgb,var(--down)_40%,transparent)] bg-down-soft px-2 py-1.5 text-[11px] text-down" role="alert">
                  You hold {currentPosition?.quantity ?? 0} {symbol}. Reduce the quantity to sell.
                </p>
              )}

              <Button
                fullWidth
                size="lg"
                variant={side === 'buy' ? 'success' : 'danger'}
                onClick={submitOrder}
                disabled={!canAfford || !hasShares || !Number(quantity)}
              >
                {side === 'buy' ? 'Place buy order' : 'Place sell order'}
              </Button>

              <p className="text-center text-[10px] text-[var(--text-tertiary)]">{SIMULATION_BADGE}</p>
            </div>
          </Panel>
        </div>

        {/* Positions / orders / history */}
        <Panel flush>
          <Tabs
            items={[
              { id: 'positions', label: 'Open Positions', count: positions.length },
              { id: 'orders', label: 'Orders', count: account.orders.length },
              { id: 'closed', label: 'Closed Trades', count: account.closedTrades.length },
              { id: 'performance', label: 'Performance' },
            ]}
            active={tab}
            onChange={setTab}
            layoutId="trading-tabs"
            className="px-2"
          />

          {tab === 'positions' && (
            <DataTable
              data={positions}
              rowKey={(p) => p.symbol}
              emptyTitle="No open positions"
              emptyDescription="Place an order to open your first simulated position."
              columns={[
                {
                  key: 'symbol',
                  header: 'Symbol',
                  accessor: (p) => p.symbol,
                  cell: (p) => (
                    <button type="button" onClick={() => setSymbol(p.symbol)} className="block text-left">
                      <span className="block font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">{p.symbol}</span>
                      <span className="block max-w-[160px] truncate text-[10px] text-[var(--text-tertiary)]">{p.name}</span>
                    </button>
                  ),
                },
                { key: 'quantity', header: 'Qty', align: 'right', accessor: (p) => p.quantity, cell: (p) => <span className="num">{formatNumber(p.quantity, p.quantity < 10 ? 4 : 0)}</span> },
                { key: 'avgPrice', header: 'Avg Price', align: 'right', accessor: (p) => p.avgPrice, cell: (p) => <span className="num">{formatPrice(p.avgPrice, p.currency)}</span> },
                { key: 'price', header: 'Last', align: 'right', accessor: (p) => p.price, cell: (p) => <AnimatedPrice value={p.price} currency={p.currency} /> },
                { key: 'day', header: 'Day', align: 'right', accessor: (p) => p.dayChangePercent, hideBelow: 'md', cell: (p) => <ChangePill value={p.dayChangePercent} size="xs" /> },
                { key: 'marketValue', header: 'Market Value', align: 'right', accessor: (p) => p.marketValue, cell: (p) => <span className="num font-semibold">{formatPrice(p.marketValue, p.currency)}</span> },
                {
                  key: 'pl',
                  header: 'Unrealised P&L',
                  align: 'right',
                  accessor: (p) => p.unrealizedPL,
                  cell: (p) => (
                    <span className="flex flex-col items-end">
                      <span className={cn('num font-semibold', p.unrealizedPL >= 0 ? 'text-up' : 'text-down')}>
                        {formatPrice(p.unrealizedPL, p.currency)}
                      </span>
                      <span className={cn('num text-[10px]', p.unrealizedPL >= 0 ? 'text-up' : 'text-down')}>
                        {formatPercent(p.unrealizedPLPercent)}
                      </span>
                    </span>
                  ),
                },
                { key: 'opened', header: 'Opened', accessor: (p) => p.openedAt, hideBelow: 'lg', cell: (p) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(p.openedAt)}</span> },
                {
                  key: 'actions',
                  header: '',
                  width: '68px',
                  sortable: false,
                  cell: (p) => (
                    <Button
                      size="xs"
                      variant="danger"
                      onClick={() => {
                        setSymbol(p.symbol);
                        setSide('sell');
                        setKind('market');
                        setQuantity(String(p.quantity));
                        toast({ title: 'Order ticket prefilled', description: `Ready to close ${p.symbol}.`, variant: 'info' });
                      }}
                    >
                      Close
                    </Button>
                  ),
                },
              ]}
            />
          )}

          {tab === 'orders' && (
            <DataTable
              data={[...account.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt))}
              rowKey={(o) => o.id}
              emptyTitle="No orders"
              emptyDescription="Orders you place appear here with their status."
              columns={[
                {
                  key: 'status',
                  header: 'Status',
                  accessor: (o) => o.status,
                  width: '90px',
                  cell: (o) => (
                    <Badge tone={o.status === 'filled' ? 'up' : o.status === 'open' ? 'accent' : o.status === 'rejected' ? 'danger' : 'outline'}>
                      {o.status}
                    </Badge>
                  ),
                },
                { key: 'symbol', header: 'Symbol', accessor: (o) => o.symbol, cell: (o) => <span className="font-semibold text-[var(--text-primary)]">{o.symbol}</span> },
                {
                  key: 'side',
                  header: 'Side',
                  accessor: (o) => o.side,
                  cell: (o) => <span className={cn('font-semibold uppercase', o.side === 'buy' ? 'text-up' : 'text-down')}>{o.side}</span>,
                },
                { key: 'kind', header: 'Type', accessor: (o) => o.kind, hideBelow: 'sm', cell: (o) => <span className="capitalize text-[var(--text-secondary)]">{o.kind}</span> },
                { key: 'quantity', header: 'Qty', align: 'right', accessor: (o) => o.quantity, cell: (o) => <span className="num">{formatNumber(o.quantity, o.quantity < 10 ? 4 : 0)}</span> },
                {
                  key: 'price',
                  header: 'Price',
                  align: 'right',
                  accessor: (o) => o.filledPrice ?? o.limitPrice ?? o.stopPrice ?? 0,
                  cell: (o) => (
                    <span className="num">
                      {o.filledPrice != null
                        ? formatPrice(o.filledPrice, 'USD')
                        : o.limitPrice != null
                          ? `${formatPrice(o.limitPrice, 'USD')} lmt`
                          : o.stopPrice != null
                            ? `${formatPrice(o.stopPrice, 'USD')} stp`
                            : '—'}
                    </span>
                  ),
                },
                { key: 'fees', header: 'Fees', align: 'right', accessor: (o) => o.fees, hideBelow: 'lg', cell: (o) => <span className="num text-[var(--text-tertiary)]">{o.fees ? formatPrice(o.fees, 'USD') : '—'}</span> },
                {
                  key: 'created',
                  header: 'Placed',
                  accessor: (o) => o.createdAt,
                  hideBelow: 'md',
                  cell: (o) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{mounted ? formatRelativeTime(o.createdAt) : formatDate(o.createdAt)}</span>,
                },
                {
                  key: 'actions',
                  header: '',
                  width: '40px',
                  sortable: false,
                  cell: (o) =>
                    o.status === 'open' ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => {
                          cancelOrder(o.id);
                          toast({ title: 'Order cancelled', variant: 'info' });
                        }}
                        aria-label="Cancel order"
                        className="text-[var(--down)]"
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </Button>
                    ) : null,
                },
              ]}
            />
          )}

          {tab === 'closed' && (
            <DataTable
              data={account.closedTrades}
              rowKey={(t) => t.id}
              emptyTitle="No closed trades"
              emptyDescription="Closed positions and their realised profit or loss appear here."
              defaultSort={{ key: 'closedAt', dir: 'desc' }}
              columns={[
                { key: 'symbol', header: 'Symbol', accessor: (t) => t.symbol, cell: (t) => <span className="font-semibold text-[var(--text-primary)]">{t.symbol}</span> },
                { key: 'quantity', header: 'Qty', align: 'right', accessor: (t) => t.quantity, cell: (t) => <span className="num">{formatNumber(t.quantity, t.quantity < 10 ? 4 : 0)}</span> },
                { key: 'entryPrice', header: 'Entry', align: 'right', accessor: (t) => t.entryPrice, cell: (t) => <span className="num">{formatPrice(t.entryPrice, 'USD')}</span> },
                { key: 'exitPrice', header: 'Exit', align: 'right', accessor: (t) => t.exitPrice, cell: (t) => <span className="num">{formatPrice(t.exitPrice, 'USD')}</span> },
                { key: 'fees', header: 'Fees', align: 'right', accessor: (t) => t.fees, hideBelow: 'md', cell: (t) => <span className="num text-[var(--text-tertiary)]">{formatPrice(t.fees, 'USD')}</span> },
                {
                  key: 'realizedPL',
                  header: 'Realised P&L',
                  align: 'right',
                  accessor: (t) => t.realizedPL,
                  cell: (t) => (
                    <span className="flex flex-col items-end">
                      <span className={cn('num font-semibold', t.realizedPL >= 0 ? 'text-up' : 'text-down')}>{formatPrice(t.realizedPL, 'USD')}</span>
                      <span className={cn('num text-[10px]', t.realizedPL >= 0 ? 'text-up' : 'text-down')}>{formatPercent(t.realizedPLPercent)}</span>
                    </span>
                  ),
                },
                { key: 'openedAt', header: 'Opened', accessor: (t) => t.openedAt, hideBelow: 'lg', cell: (t) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(t.openedAt)}</span> },
                { key: 'closedAt', header: 'Closed', accessor: (t) => t.closedAt, hideBelow: 'md', cell: (t) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(t.closedAt)}</span> },
              ]}
            />
          )}

          {tab === 'performance' && (
            <div className="grid gap-3 p-3 lg:grid-cols-2">
              <div>
                <h3 className="label-xs mb-2">Trading Statistics</h3>
                <div className="grid grid-cols-2 gap-2">
                  <PerfTile label="Total Trades" value={String(stats.totalTrades)} />
                  <PerfTile label="Win Rate" value={`${stats.winRate.toFixed(1)}%`} tone={stats.winRate >= 50 ? 'up' : 'down'} />
                  <PerfTile label="Average Win" value={formatPrice(stats.avgWin, 'USD')} tone="up" />
                  <PerfTile label="Average Loss" value={formatPrice(stats.avgLoss, 'USD')} tone="down" />
                  <PerfTile label="Profit Factor" value={stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2)} tone={stats.profitFactor >= 1 ? 'up' : 'down'} />
                  <PerfTile label="Open Orders" value={String(stats.openOrders)} />
                </div>

                <h3 className="label-xs mb-2 mt-4">Account Composition</h3>
                <div className="space-y-1.5">
                  <CompositionBar label="Cash" value={account.cash} total={stats.equity} colour="var(--accent)" />
                  <CompositionBar label="Positions" value={stats.positionsValue} total={stats.equity} colour="var(--up)" />
                </div>
              </div>

              <div>
                <h3 className="label-xs mb-2">Best & Worst Trades</h3>
                {stats.bestTrade ? (
                  <div className="mb-2 rounded border border-[color-mix(in_srgb,var(--up)_35%,transparent)] bg-up-soft p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">{stats.bestTrade.symbol}</span>
                      <span className="num text-[14px] font-bold text-up">{formatPrice(stats.bestTrade.realizedPL, 'USD')}</span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-[var(--text-tertiary)]">
                      {stats.bestTrade.quantity} @ {formatPrice(stats.bestTrade.entryPrice, 'USD')} → {formatPrice(stats.bestTrade.exitPrice, 'USD')} ·{' '}
                      {formatPercent(stats.bestTrade.realizedPLPercent)}
                    </p>
                  </div>
                ) : (
                  <p className="mb-2 text-[11.5px] text-[var(--text-tertiary)]">No closed trades yet.</p>
                )}

                {stats.worstTrade && stats.worstTrade.id !== stats.bestTrade?.id && (
                  <div className="rounded border border-[color-mix(in_srgb,var(--down)_35%,transparent)] bg-down-soft p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">{stats.worstTrade.symbol}</span>
                      <span className="num text-[14px] font-bold text-down">{formatPrice(stats.worstTrade.realizedPL, 'USD')}</span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-[var(--text-tertiary)]">
                      {stats.worstTrade.quantity} @ {formatPrice(stats.worstTrade.entryPrice, 'USD')} → {formatPrice(stats.worstTrade.exitPrice, 'USD')} ·{' '}
                      {formatPercent(stats.worstTrade.realizedPLPercent)}
                    </p>
                  </div>
                )}

                <p className="mt-4 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
                  Profit factor is gross profit divided by gross loss — above 1.0 means winners outweigh
                  losers in aggregate. A high win rate with a profit factor below 1.0 indicates losses are
                  larger than wins, which is the most common failure pattern in discretionary trading.
                </p>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetAccount();
          toast({ title: 'Account reset', description: 'Balance restored and all positions cleared.', variant: 'success' });
        }}
        title="Reset paper-trading account?"
        description="All positions, orders and trade history will be cleared and the virtual balance restored to its starting value."
        confirmLabel="Reset account"
        destructive
      />
    </>
  );
}

function StatTile({
  icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: 'up' | 'down';
}) {
  return (
    <div className="panel px-3 py-2.5">
      <span className="flex items-center gap-1.5 text-[var(--text-tertiary)]">
        {icon}
        <span className="label-xs">{label}</span>
      </span>
      <p className={cn('num mt-1 text-[17px] font-bold leading-none', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
      {sub && <p className="mt-1 truncate text-[10.5px] text-[var(--text-tertiary)]">{sub}</p>}
    </div>
  );
}

function EstimateRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[var(--text-tertiary)]">{label}</span>
      <span className={cn('num', bold ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]')}>{value}</span>
    </div>
  );
}

function PerfTile({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2">
      <p className="label-xs">{label}</p>
      <p className={cn('num mt-0.5 text-[15px] font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>{value}</p>
    </div>
  );
}

function CompositionBar({ label, value, total, colour }: { label: string; value: number; total: number; colour: string }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="num text-[var(--text-primary)]">
          {formatPrice(value, 'USD')} ({pct.toFixed(1)}%)
        </span>
      </div>
      <div className="mt-0.5 h-1.5 rounded-full bg-[var(--bg-elevated)]">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: colour }} />
      </div>
    </div>
  );
}
