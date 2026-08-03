'use client';

/**
 * Portfolio tracker.
 *
 * The ledger is the source of truth: holdings, realised/unrealised P&L,
 * dividend income and fees are all derived by replaying transactions through
 * `valuePortfolio`. Nothing is stored pre-computed, so an edit anywhere
 * immediately and correctly reprices the whole book.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  Coins,
  Download,
  FileText,
  Gauge,
  Percent,
  PieChart,
  Plus,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { Transaction, TransactionType } from '@/types/app';
import { getAsset } from '@/lib/market/universe';
import {
  benchmarkCorrelations,
  dividendHistory,
  performanceHistory,
  valuePortfolio,
} from '@/lib/market/portfolio';
import { search as runSearch } from '@/lib/market/search';
import { getQuote } from '@/lib/market/quotes';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useDebounced } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button, LinkButton } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Dropdown } from '@/components/ui/Dropdown';
import { ChangePill } from '@/components/market/PriceChange';
import { AllocationDonut, PerformanceChart } from '@/components/portfolio/PortfolioCharts';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatDate, formatNumber, formatPercent, formatPrice } from '@/lib/utils/format';

export default function PortfolioPage() {
  const portfolios = useWorkspaceStore((s) => s.portfolios);
  const activeId = useWorkspaceStore((s) => s.activePortfolioId);
  const setActive = useWorkspaceStore((s) => s.setActivePortfolio);
  const createPortfolio = useWorkspaceStore((s) => s.createPortfolio);
  const deletePortfolio = useWorkspaceStore((s) => s.deletePortfolio);
  const addTransaction = useWorkspaceStore((s) => s.addTransaction);
  const deleteTransaction = useWorkspaceStore((s) => s.deleteTransaction);
  const toast = useUiStore((s) => s.toast);

  const [tab, setTab] = useState('holdings');
  const [txOpen, setTxOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const portfolio = portfolios.find((p) => p.id === activeId) ?? portfolios[0];

  const summary = useMemo(() => (portfolio ? valuePortfolio(portfolio) : null), [portfolio]);
  const performance = useMemo(
    () => (portfolio ? performanceHistory(portfolio, 252, portfolio.benchmarkSymbol) : []),
    [portfolio],
  );
  const dividends = useMemo(() => (portfolio ? dividendHistory(portfolio) : []), [portfolio]);
  const correlations = useMemo(
    () => (summary ? benchmarkCorrelations(summary, portfolio?.benchmarkSymbol ?? 'SPX') : []),
    [summary, portfolio],
  );

  const transactions = useMemo(
    () => [...(portfolio?.transactions ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [portfolio],
  );

  if (!portfolio || !summary) {
    return (
      <>
        <PageHeader title="Portfolio" description="Track holdings, performance, allocation and risk." />
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No portfolio yet"
          description="Create a portfolio to record holdings and see full performance and risk analytics."
          action={
            <Button variant="primary" onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Create portfolio
            </Button>
          }
        />
        <CreatePortfolioModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreate={(name, currency, cash) => {
            createPortfolio(name, currency, cash);
            toast({ title: 'Portfolio created', variant: 'success' });
          }}
        />
      </>
    );
  }

  const cur = summary.baseCurrency;

  function exportHoldings() {
    const csv = toCsv(summary!.holdings, [
      { key: 'symbol', label: 'Symbol', value: (h) => h.symbol },
      { key: 'name', label: 'Name', value: (h) => h.name },
      { key: 'sector', label: 'Sector', value: (h) => h.sector },
      { key: 'quantity', label: 'Quantity', value: (h) => h.quantity },
      { key: 'avgCost', label: 'Average Cost', value: (h) => h.avgCost },
      { key: 'costBasis', label: 'Cost Basis', value: (h) => h.costBasis },
      { key: 'price', label: 'Current Price', value: (h) => h.price },
      { key: 'marketValue', label: 'Market Value', value: (h) => h.marketValue },
      { key: 'dayChange', label: 'Day Change', value: (h) => h.dayChange },
      { key: 'unrealizedPL', label: 'Unrealised P&L', value: (h) => h.unrealizedPL },
      { key: 'unrealizedPLPercent', label: 'Unrealised P&L %', value: (h) => h.unrealizedPLPercent },
      { key: 'realizedPL', label: 'Realised P&L', value: (h) => h.realizedPL },
      { key: 'dividendIncome', label: 'Dividend Income', value: (h) => h.dividendIncome },
      { key: 'weight', label: 'Weight %', value: (h) => h.weight },
      { key: 'fees', label: 'Fees', value: (h) => h.fees },
    ]);
    downloadCsv(exportFilename(`portfolio-${summary!.name}`, 'csv'), csv);
    toast({ title: 'Holdings exported', variant: 'success' });
  }

  function exportTransactions() {
    const csv = toCsv(transactions, [
      { key: 'date', label: 'Date', value: (t) => t.date },
      { key: 'symbol', label: 'Symbol', value: (t) => t.symbol },
      { key: 'type', label: 'Type', value: (t) => t.type },
      { key: 'quantity', label: 'Quantity', value: (t) => t.quantity },
      { key: 'price', label: 'Price', value: (t) => t.price },
      { key: 'fees', label: 'Fees', value: (t) => t.fees },
      { key: 'value', label: 'Value', value: (t) => t.price * t.quantity },
      { key: 'notes', label: 'Notes', value: (t) => t.notes ?? '' },
    ]);
    downloadCsv(exportFilename(`transactions-${summary!.name}`, 'csv'), csv);
    toast({ title: 'Transactions exported', variant: 'success' });
  }

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={summary.name}
        description={portfolio.description ?? 'Holdings, performance attribution, allocation and risk analytics.'}
        actions={
          <>
            <Dropdown
              label="Portfolios"
              trigger={
                <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 text-[13px] transition-colors hover:bg-[var(--bg-hover)]">
                  <Briefcase className="h-3.5 w-3.5" aria-hidden />
                  {portfolios.length} portfolio{portfolios.length === 1 ? '' : 's'}
                </span>
              }
              items={[
                ...portfolios.map((p) => ({
                  id: p.id,
                  label: p.name,
                  checked: p.id === portfolio.id,
                  onSelect: () => setActive(p.id),
                })),
                { id: 'new', label: 'New portfolio…', icon: <Plus className="h-3.5 w-3.5" />, separatorBefore: true, onSelect: () => setCreateOpen(true) },
                ...(portfolios.length > 1
                  ? [{ id: 'delete', label: `Delete "${portfolio.name}"`, icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, onSelect: () => setDeleteOpen(true) }]
                  : []),
              ]}
            />
            <Button size="md" variant="secondary" onClick={exportHoldings} leftIcon={<Download className="h-3.5 w-3.5" />}>
              Export
            </Button>
            <LinkButton
              href={`/reports?type=portfolio_performance&portfolio=${portfolio.id}`}
              size="md"
              variant="secondary"
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Report
            </LinkButton>
            <Button size="md" variant="primary" onClick={() => setTxOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add transaction
            </Button>
          </>
        }
      />

      <div className="space-y-3 p-3 sm:p-4">
        {/* Summary tiles */}
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <SummaryTile icon={<Wallet className="h-3.5 w-3.5" />} label="Total Value" value={formatPrice(summary.totalValue, cur)} sub={`${formatPrice(summary.cash, cur)} cash`} />
          <SummaryTile icon={<Coins className="h-3.5 w-3.5" />} label="Invested" value={formatPrice(summary.totalInvested, cur)} sub={`${summary.holdings.length} positions`} />
          <SummaryTile
            icon={<TrendingUp className="h-3.5 w-3.5" />}
            label="Day Change"
            value={formatPrice(summary.dayChange, cur)}
            change={summary.dayChangePercent}
            tone={summary.dayChange >= 0 ? 'up' : 'down'}
          />
          <SummaryTile
            icon={<Percent className="h-3.5 w-3.5" />}
            label="Total P&L"
            value={formatPrice(summary.totalPL, cur)}
            change={summary.totalPLPercent}
            tone={summary.totalPL >= 0 ? 'up' : 'down'}
          />
          <SummaryTile
            icon={<BarChart3 className="h-3.5 w-3.5" />}
            label="Unrealised"
            value={formatPrice(summary.unrealizedPL, cur)}
            sub={`Realised ${formatPrice(summary.realizedPL, cur)}`}
            tone={summary.unrealizedPL >= 0 ? 'up' : 'down'}
          />
          <SummaryTile
            icon={<Gauge className="h-3.5 w-3.5" />}
            label="Risk Score"
            value={`${summary.riskScore}/100`}
            sub={`β ${summary.beta.toFixed(2)} · σ ${summary.volatility.toFixed(1)}%`}
            tone={summary.riskScore > 60 ? 'down' : 'up'}
          />
        </div>

        {/* Performance + allocation */}
        <div className="grid gap-3 xl:grid-cols-3">
          <Panel
            className="xl:col-span-2"
            title="Performance vs Benchmark"
            subtitle={`Indexed to 100 · benchmark ${portfolio.benchmarkSymbol}`}
            icon={<TrendingUp className="h-3.5 w-3.5" />}
          >
            {performance.length ? (
              <PerformanceChart data={performance} benchmarkLabel={portfolio.benchmarkSymbol} height={264} />
            ) : (
              <EmptyState compact icon={<TrendingUp className="h-4 w-4" />} title="No history yet" description="Add holdings to see a performance path." />
            )}
          </Panel>

          <Panel title="Allocation" icon={<PieChart className="h-3.5 w-3.5" />}>
            <Tabs
              variant="segmented"
              size="sm"
              layoutId="alloc-tabs"
              active={tab === 'holdings' ? 'asset' : tab}
              onChange={() => undefined}
              items={[{ id: 'asset', label: 'By Asset' }]}
              className="mb-2 hidden"
            />
            <AllocationDonut
              slices={summary.byAsset.slice(0, 9)}
              currency={cur}
              centerLabel="Market value"
              centerValue={formatCompact(summary.marketValue, cur)}
            />
          </Panel>
        </div>

        {/* Allocation breakdowns */}
        <div className="grid gap-3 lg:grid-cols-3">
          <AllocationPanel title="Sector Allocation" slices={summary.bySector} currency={cur} />
          <AllocationPanel title="Country Allocation" slices={summary.byCountry} currency={cur} />
          <AllocationPanel title="Asset Class" slices={summary.byType} currency={cur} />
        </div>

        {/* Best / worst */}
        <div className="grid gap-3 sm:grid-cols-2">
          {summary.bestPerformer && (
            <Panel title="Best Performer" icon={<TrendingUp className="h-3.5 w-3.5" />}>
              <PerformerCard holding={summary.bestPerformer} currency={cur} tone="up" />
            </Panel>
          )}
          {summary.worstPerformer && (
            <Panel title="Worst Performer" icon={<ShieldAlert className="h-3.5 w-3.5" />}>
              <PerformerCard holding={summary.worstPerformer} currency={cur} tone="down" />
            </Panel>
          )}
        </div>

        {/* Tabs: holdings / transactions / dividends / risk */}
        <Panel flush>
          <div className="flex items-center justify-between px-2">
            <Tabs
              items={[
                { id: 'holdings', label: 'Holdings', count: summary.holdings.length },
                { id: 'transactions', label: 'Transactions', count: transactions.length },
                { id: 'dividends', label: 'Dividends', count: dividends.length },
                { id: 'risk', label: 'Risk Analysis' },
              ]}
              active={tab}
              onChange={setTab}
              layoutId="portfolio-tabs"
            />
            {tab === 'transactions' && (
              <Button size="xs" variant="ghost" onClick={exportTransactions} leftIcon={<Download className="h-2.5 w-2.5" />}>
                CSV
              </Button>
            )}
          </div>

          {tab === 'holdings' && (
            <DataTable
              data={summary.holdings}
              rowKey={(h) => h.symbol}
              defaultSort={{ key: 'marketValue', dir: 'desc' }}
              columns={[
                {
                  key: 'symbol',
                  header: 'Symbol',
                  accessor: (h) => h.symbol,
                  width: '104px',
                  cell: (h) => (
                    <Link href={`/markets/${h.symbol}`} className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">
                      {h.symbol}
                    </Link>
                  ),
                },
                { key: 'name', header: 'Name', accessor: (h) => h.name, hideBelow: 'lg', cell: (h) => <span className="block max-w-[180px] truncate text-[var(--text-secondary)]">{h.name}</span> },
                { key: 'sector', header: 'Sector', accessor: (h) => h.sector, hideBelow: 'xl', cell: (h) => <span className="text-[var(--text-tertiary)]">{h.sector}</span> },
                { key: 'quantity', header: 'Qty', align: 'right', accessor: (h) => h.quantity, cell: (h) => <span className="num">{formatNumber(h.quantity, h.quantity < 10 ? 4 : 0)}</span> },
                { key: 'avgCost', header: 'Avg Cost', align: 'right', accessor: (h) => h.avgCost, hideBelow: 'md', cell: (h) => <span className="num">{formatPrice(h.avgCost, h.currency)}</span> },
                { key: 'price', header: 'Price', align: 'right', accessor: (h) => h.price, cell: (h) => <span className="num">{formatPrice(h.price, h.currency)}</span> },
                { key: 'marketValue', header: 'Market Value', align: 'right', accessor: (h) => h.marketValue, cell: (h) => <span className="num font-semibold">{formatPrice(h.marketValue, h.currency)}</span> },
                { key: 'dayChange', header: 'Day', align: 'right', accessor: (h) => h.dayChangePercent, hideBelow: 'lg', cell: (h) => <ChangePill value={h.dayChangePercent} size="xs" /> },
                {
                  key: 'unrealizedPL',
                  header: 'Unrealised P&L',
                  align: 'right',
                  accessor: (h) => h.unrealizedPL,
                  cell: (h) => (
                    <span className="flex flex-col items-end">
                      <span className={cn('num font-semibold', h.unrealizedPL >= 0 ? 'text-up' : 'text-down')}>
                        {formatPrice(h.unrealizedPL, h.currency)}
                      </span>
                      <span className={cn('num text-[10px]', h.unrealizedPL >= 0 ? 'text-up' : 'text-down')}>
                        {formatPercent(h.unrealizedPLPercent)}
                      </span>
                    </span>
                  ),
                },
                { key: 'realizedPL', header: 'Realised', align: 'right', accessor: (h) => h.realizedPL, hideBelow: 'xl', cell: (h) => <span className={cn('num', h.realizedPL >= 0 ? 'text-up' : 'text-down')}>{h.realizedPL !== 0 ? formatPrice(h.realizedPL, h.currency) : '—'}</span> },
                { key: 'dividendIncome', header: 'Dividends', align: 'right', accessor: (h) => h.dividendIncome, hideBelow: 'xl', cell: (h) => <span className="num text-[var(--text-secondary)]">{h.dividendIncome > 0 ? formatPrice(h.dividendIncome, h.currency) : '—'}</span> },
                {
                  key: 'weight',
                  header: 'Weight',
                  align: 'right',
                  accessor: (h) => h.weight,
                  cell: (h) => (
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="num text-[var(--text-secondary)]">{h.weight.toFixed(1)}%</span>
                      <span className="h-0.5 w-10 rounded-full bg-[var(--bg-elevated)]">
                        <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, h.weight)}%` }} />
                      </span>
                    </span>
                  ),
                },
              ]}
              emptyTitle="No holdings"
              emptyDescription="Record a buy transaction to open your first position."
            />
          )}

          {tab === 'transactions' && (
            <DataTable
              data={transactions}
              rowKey={(t) => t.id}
              columns={[
                { key: 'date', header: 'Date', accessor: (t) => t.date, cell: (t) => <span className="num">{formatDate(t.date)}</span> },
                {
                  key: 'type',
                  header: 'Type',
                  accessor: (t) => t.type,
                  cell: (t) => (
                    <Badge tone={t.type === 'buy' ? 'up' : t.type === 'sell' ? 'down' : t.type === 'dividend' ? 'accent' : 'outline'}>
                      {t.type}
                    </Badge>
                  ),
                },
                {
                  key: 'symbol',
                  header: 'Symbol',
                  accessor: (t) => t.symbol,
                  cell: (t) =>
                    t.symbol === 'CASH' ? (
                      <span className="text-[var(--text-tertiary)]">CASH</span>
                    ) : (
                      <Link href={`/markets/${t.symbol}`} className="font-semibold hover:text-[var(--accent)]">
                        {t.symbol}
                      </Link>
                    ),
                },
                { key: 'quantity', header: 'Qty', align: 'right', accessor: (t) => t.quantity, cell: (t) => <span className="num">{formatNumber(t.quantity, t.quantity < 10 ? 4 : 0)}</span> },
                { key: 'price', header: 'Price', align: 'right', accessor: (t) => t.price, cell: (t) => <span className="num">{formatPrice(t.price, cur)}</span> },
                { key: 'fees', header: 'Fees', align: 'right', accessor: (t) => t.fees, hideBelow: 'md', cell: (t) => <span className="num text-[var(--text-tertiary)]">{t.fees ? formatPrice(t.fees, cur) : '—'}</span> },
                {
                  key: 'value',
                  header: 'Value',
                  align: 'right',
                  accessor: (t) => t.price * t.quantity,
                  cell: (t) => <span className="num font-semibold">{formatPrice(t.price * t.quantity, cur)}</span>,
                },
                { key: 'notes', header: 'Notes', accessor: (t) => t.notes ?? '', hideBelow: 'xl', cell: (t) => <span className="text-[var(--text-tertiary)]">{t.notes ?? '—'}</span> },
                {
                  key: 'actions',
                  header: '',
                  width: '40px',
                  sortable: false,
                  cell: (t) => (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => {
                        deleteTransaction(portfolio.id, t.id);
                        toast({ title: 'Transaction deleted', variant: 'info' });
                      }}
                      aria-label="Delete transaction"
                      className="text-[var(--down)]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden />
                    </Button>
                  ),
                },
              ]}
              emptyTitle="No transactions"
              emptyDescription="Record buys, sells, dividends and cash movements here."
            />
          )}

          {tab === 'dividends' && (
            <DataTable
              data={dividends}
              rowKey={(d) => d.symbol}
              columns={[
                { key: 'symbol', header: 'Symbol', accessor: (d) => d.symbol, cell: (d) => <Link href={`/markets/${d.symbol}`} className="font-semibold hover:text-[var(--accent)]">{d.symbol}</Link> },
                { key: 'name', header: 'Name', accessor: (d) => d.name, hideBelow: 'md', cell: (d) => <span className="text-[var(--text-secondary)]">{d.name}</span> },
                { key: 'count', header: 'Payments', align: 'right', accessor: (d) => d.count, cell: (d) => <span className="num">{d.count}</span> },
                { key: 'total', header: 'Total Received', align: 'right', accessor: (d) => d.total, cell: (d) => <span className="num font-semibold text-up">{formatPrice(d.total, cur)}</span> },
                { key: 'last', header: 'Last Payment', accessor: (d) => d.last, cell: (d) => formatDate(d.last), hideBelow: 'sm' },
              ]}
              emptyTitle="No dividend income"
              emptyDescription="Dividend receipts recorded in the ledger appear here."
              footer={
                dividends.length ? (
                  <span className="flex justify-between text-[11.5px]">
                    <span className="text-[var(--text-tertiary)]">Total dividend income</span>
                    <span className="num font-semibold text-up">{formatPrice(summary.dividendIncome, cur)}</span>
                  </span>
                ) : undefined
              }
            />
          )}

          {tab === 'risk' && (
            <div className="grid gap-3 p-3 lg:grid-cols-2">
              <div>
                <h3 className="label-xs mb-2">Portfolio Risk Metrics</h3>
                <div className="grid grid-cols-2 gap-2">
                  <RiskTile label="Composite Risk" value={`${summary.riskScore}/100`} tone={summary.riskScore > 60 ? 'down' : 'up'} />
                  <RiskTile label="Diversification" value={`${summary.diversification}/100`} tone={summary.diversification >= 60 ? 'up' : 'down'} />
                  <RiskTile label="Annualised Volatility" value={`${summary.volatility.toFixed(2)}%`} />
                  <RiskTile label="Portfolio Beta" value={summary.beta.toFixed(2)} />
                  <RiskTile label="Sharpe Ratio" value={summary.sharpe.toFixed(2)} tone={summary.sharpe >= 1 ? 'up' : undefined} />
                  <RiskTile label="Max Drawdown" value={`${summary.maxDrawdown.toFixed(2)}%`} tone="down" />
                </div>

                <h3 className="label-xs mb-2 mt-4">Stress Scenarios</h3>
                <div className="space-y-1.5">
                  {[5, 10, 20, 30].map((pct) => {
                    const impact = -summary.marketValue * (summary.beta * (pct / 100));
                    return (
                      <div key={pct} className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-1.5">
                        <span className="text-[11.5px] text-[var(--text-secondary)]">
                          Market falls {pct}%
                        </span>
                        <span className="num text-[12px] font-semibold text-down">{formatPrice(impact, cur)}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
                  Linear beta approximations. Real drawdowns are typically worse because correlations
                  converge towards one during market stress.
                </p>
              </div>

              <div>
                <h3 className="label-xs mb-2">Benchmark Correlation</h3>
                <div className="overflow-hidden rounded border border-[var(--border-subtle)]">
                  <DataTable
                    data={correlations}
                    rowKey={(c) => c.symbol}
                    dense
                    columns={[
                      { key: 'symbol', header: 'Symbol', accessor: (c) => c.symbol, cell: (c) => <Link href={`/markets/${c.symbol}`} className="font-semibold hover:text-[var(--accent)]">{c.symbol}</Link> },
                      {
                        key: 'correlation',
                        header: `Corr. to ${portfolio.benchmarkSymbol}`,
                        align: 'right',
                        accessor: (c) => c.correlation,
                        cell: (c) => (
                          <span className="flex items-center justify-end gap-1.5">
                            <span className="h-1 w-12 rounded-full bg-[var(--bg-elevated)]">
                              <span
                                className="block h-full rounded-full"
                                style={{
                                  width: `${Math.abs(c.correlation) * 100}%`,
                                  background: c.correlation > 0.7 ? 'var(--down)' : c.correlation > 0.4 ? 'var(--accent)' : 'var(--up)',
                                }}
                              />
                            </span>
                            <span className="num w-9 text-right">{c.correlation.toFixed(2)}</span>
                          </span>
                        ),
                      },
                      { key: 'beta', header: 'Beta', align: 'right', accessor: (c) => c.beta, cell: (c) => <span className="num">{c.beta.toFixed(2)}</span> },
                    ]}
                  />
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
                  Positions with high correlation to the benchmark add market beta rather than
                  diversification. Genuine risk reduction comes from adding low-correlation exposures.
                </p>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <AddTransactionModal
        open={txOpen}
        onClose={() => setTxOpen(false)}
        currency={cur}
        onSubmit={(tx) => {
          addTransaction(portfolio.id, tx);
        }}
      />

      <CreatePortfolioModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(name, currency, cash) => {
          createPortfolio(name, currency, cash);
          toast({ title: 'Portfolio created', description: name, variant: 'success' });
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          deletePortfolio(portfolio.id);
          toast({ title: 'Portfolio deleted', variant: 'info' });
        }}
        title="Delete portfolio?"
        description={`"${portfolio.name}" and its ${transactions.length} transactions will be permanently removed.`}
        confirmLabel="Delete portfolio"
        destructive
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Fragments                                  */
/* -------------------------------------------------------------------------- */

function SummaryTile({
  icon,
  label,
  value,
  sub,
  change,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  change?: number;
  tone?: 'up' | 'down';
}) {
  return (
    <div className="panel px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[var(--text-tertiary)]">
        {icon}
        <span className="label-xs">{label}</span>
      </div>
      <p className={cn('num mt-1 text-[17px] font-bold leading-none', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
      {change != null ? (
        <div className="mt-1">
          <ChangePill value={change} size="xs" />
        </div>
      ) : sub ? (
        <p className="mt-1 truncate text-[10.5px] text-[var(--text-tertiary)]">{sub}</p>
      ) : null}
    </div>
  );
}

function AllocationPanel({
  title,
  slices,
  currency,
}: {
  title: string;
  slices: { label: string; value: number; percent: number; changePercent: number }[];
  currency: string;
}) {
  return (
    <Panel title={title} scroll className="max-h-[300px]">
      {slices.map((s) => (
        <div key={s.label} className="mb-2">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="truncate text-[var(--text-secondary)]">{s.label}</span>
            <span className="num shrink-0 font-semibold text-[var(--text-primary)]">{s.percent.toFixed(1)}%</span>
          </div>
          <div className="mt-0.5 h-1.5 rounded-full bg-[var(--bg-elevated)]">
            <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-500" style={{ width: `${s.percent}%` }} />
          </div>
          <p className="mt-0.5 flex justify-between text-[10px] text-[var(--text-tertiary)]">
            <span className="num">{formatPrice(s.value, currency)}</span>
            <span className={cn('num', s.changePercent >= 0 ? 'text-up' : 'text-down')}>{formatPercent(s.changePercent)}</span>
          </p>
        </div>
      ))}
    </Panel>
  );
}

function PerformerCard({
  holding,
  currency,
  tone,
}: {
  holding: { symbol: string; name: string; unrealizedPL: number; unrealizedPLPercent: number; marketValue: number; weight: number };
  currency: string;
  tone: 'up' | 'down';
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <Link href={`/markets/${holding.symbol}`} className="text-[15px] font-bold text-[var(--text-primary)] hover:text-[var(--accent)]">
          {holding.symbol}
        </Link>
        <p className="truncate text-[11px] text-[var(--text-tertiary)]">{holding.name}</p>
        <p className="mt-1 text-[10.5px] text-[var(--text-tertiary)]">
          {holding.weight.toFixed(1)}% of book · {formatPrice(holding.marketValue, currency)}
        </p>
      </div>
      <div className="text-right">
        <p className={cn('num text-[18px] font-bold', tone === 'up' ? 'text-up' : 'text-down')}>
          {formatPercent(holding.unrealizedPLPercent)}
        </p>
        <p className={cn('num text-[11.5px]', tone === 'up' ? 'text-up' : 'text-down')}>
          {formatPrice(holding.unrealizedPL, currency)}
        </p>
      </div>
    </div>
  );
}

function RiskTile({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2">
      <p className="label-xs">{label}</p>
      <p className={cn('num mt-0.5 text-[15px] font-semibold', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Modals                                    */
/* -------------------------------------------------------------------------- */

function AddTransactionModal({
  open,
  onClose,
  currency,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  onSubmit: (tx: Omit<Transaction, 'id' | 'portfolioId' | 'createdAt'>) => void;
}) {
  const [type, setType] = useState<TransactionType>('buy');
  const [symbolQuery, setSymbolQuery] = useState('');
  const [symbol, setSymbol] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [fees, setFees] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const debounced = useDebounced(symbolQuery, 130);
  const results = useMemo(
    () => (debounced && !symbol ? runSearch(debounced, { limit: 6, kinds: ['asset'], includeQuotes: false }) : []),
    [debounced, symbol],
  );

  const needsSymbol = type !== 'deposit' && type !== 'withdrawal';

  function reset() {
    setSymbol('');
    setSymbolQuery('');
    setQuantity('');
    setPrice('');
    setFees('');
    setNotes('');
    setError('');
  }

  function submit() {
    setError('');
    if (needsSymbol && !symbol) return setError('Select an instrument.');
    const q = type === 'deposit' || type === 'withdrawal' ? 1 : Number(quantity);
    const p = Number(price);
    if (needsSymbol && (!Number.isFinite(q) || q <= 0)) return setError('Quantity must be greater than zero.');
    if (!Number.isFinite(p) || p <= 0) return setError('Enter a valid amount.');

    onSubmit({
      symbol: needsSymbol ? symbol : 'CASH',
      type,
      quantity: q,
      price: p,
      fees: Number(fees) || 0,
      date,
      notes: notes.trim() || null,
    });
    reset();
    onClose();
  }

  function pickSymbol(sym: string) {
    setSymbol(sym);
    setSymbolQuery(sym);
    const quote = getQuote(sym);
    if (!price) setPrice(String(quote.price));
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Record transaction"
      description="Buys, sells, dividends and cash movements all flow through the same ledger."
      size="md"
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={() => { reset(); onClose(); }}>Cancel</Button>
          <Button size="sm" variant="primary" onClick={submit} leftIcon={<ArrowLeftRight className="h-3 w-3" />}>
            Record transaction
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select
          label="Transaction type"
          value={type}
          onChange={(e) => setType(e.target.value as TransactionType)}
          options={[
            { value: 'buy', label: 'Buy' },
            { value: 'sell', label: 'Sell' },
            { value: 'dividend', label: 'Dividend received' },
            { value: 'split', label: 'Stock split (price = ratio)' },
            { value: 'deposit', label: 'Cash deposit' },
            { value: 'withdrawal', label: 'Cash withdrawal' },
          ]}
        />

        {needsSymbol && (
          <div className="relative">
            <Input
              label="Instrument"
              value={symbolQuery}
              onChange={(e) => {
                setSymbolQuery(e.target.value);
                setSymbol('');
              }}
              placeholder="Search by symbol or company"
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
                      onClick={() => pickSymbol(r.id)}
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
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {needsSymbol && (
            <Input
              label={type === 'split' ? 'Shares held' : 'Quantity'}
              type="number"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0"
            />
          )}
          <Input
            label={
              type === 'split'
                ? 'Split ratio (e.g. 2 for 2-for-1)'
                : type === 'dividend'
                  ? `Dividend per share (${currency})`
                  : type === 'deposit' || type === 'withdrawal'
                    ? `Amount (${currency})`
                    : `Price (${currency})`
            }
            type="number"
            step="any"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {(type === 'buy' || type === 'sell') && (
            <Input
              label={`Brokerage & fees (${currency})`}
              type="number"
              step="any"
              value={fees}
              onChange={(e) => setFees(e.target.value)}
              placeholder="0.00"
            />
          )}
        </div>

        <Input label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Rationale or reference" />

        {error && <p className="text-[11.5px] text-[var(--down)]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}

function CreatePortfolioModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, currency: string, cash: number) => void;
}) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [cash, setCash] = useState('100000');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create portfolio"
      description="Portfolios are valued from their transaction ledger, so opening cash matters."
      size="sm"
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!name.trim()}
            onClick={() => {
              onCreate(name.trim(), currency, Number(cash) || 0);
              setName('');
              onClose();
            }}
          >
            Create
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input label="Portfolio name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Long-Term Compounders" data-autofocus />
        <Select
          label="Base currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          options={[
            { value: 'USD', label: 'US Dollar (USD)' },
            { value: 'INR', label: 'Indian Rupee (INR)' },
            { value: 'EUR', label: 'Euro (EUR)' },
            { value: 'GBP', label: 'Pound Sterling (GBP)' },
          ]}
        />
        <Input label="Opening cash balance" type="number" step="any" value={cash} onChange={(e) => setCash(e.target.value)} />
      </div>
    </Modal>
  );
}
