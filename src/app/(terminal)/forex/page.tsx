'use client';

/**
 * Foreign exchange terminal — pairs, a working currency converter, central-bank
 * policy rates and the FX-relevant slice of the economic calendar.
 */

import { useMemo, useState } from 'react';
import { ArrowLeftRight, CalendarDays, DollarSign, Landmark, RefreshCw } from 'lucide-react';
import { getQuote } from '@/lib/market/quotes';
import { getAssetsByType } from '@/lib/market/universe';
import { getSeries } from '@/lib/market/series';
import { queryEvents } from '@/lib/market/calendar';
import { economicIndicators } from '@/lib/market/quotes';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Input, Select } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { QuoteTable } from '@/components/market/QuoteTable';
import { PriceChart } from '@/components/charts/PriceChart';
import { COUNTRY_FLAGS } from '@/lib/market/universe';
import { cn } from '@/lib/utils/cn';
import { formatDate, formatNumber, formatPercent } from '@/lib/utils/format';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CHF', 'CAD', 'AUD', 'NZD', 'CNY'];

/**
 * Cross rate between any two currencies, triangulated through USD using the
 * quoted pairs in the universe.
 */
function rateToUsd(currency: string): number {
  if (currency === 'USD') return 1;
  const direct: Record<string, { symbol: string; invert: boolean }> = {
    EUR: { symbol: 'EURUSD', invert: false },
    GBP: { symbol: 'GBPUSD', invert: false },
    AUD: { symbol: 'AUDUSD', invert: false },
    NZD: { symbol: 'NZDUSD', invert: false },
    JPY: { symbol: 'USDJPY', invert: true },
    INR: { symbol: 'USDINR', invert: true },
    CHF: { symbol: 'USDCHF', invert: true },
    CAD: { symbol: 'USDCAD', invert: true },
    CNY: { symbol: 'USDCNY', invert: true },
  };
  const entry = direct[currency];
  if (!entry) return 1;
  const price = getQuote(entry.symbol).price;
  return entry.invert ? 1 / price : price;
}

function convert(amount: number, from: string, to: string): number {
  const usd = amount * rateToUsd(from);
  return usd / rateToUsd(to);
}

const CENTRAL_BANKS = [
  { bank: 'Federal Reserve', country: 'US' as const, indicator: 'Fed Funds Rate' },
  { bank: 'European Central Bank', country: 'EU' as const, indicator: 'ECB Deposit Rate' },
  { bank: 'Bank of England', country: 'GB' as const, indicator: 'BoE Bank Rate' },
  { bank: 'Bank of Japan', country: 'JP' as const, indicator: 'BoJ Policy Rate' },
  { bank: 'Reserve Bank of India', country: 'IN' as const, indicator: 'RBI Repo Rate' },
];

export default function ForexPage() {
  const pairs = useMemo(() => getAssetsByType('forex').map((a) => a.symbol), []);
  const quotes = useLiveQuotes(pairs);
  const [selected, setSelected] = useState('EURUSD');
  const [timeframe, setTimeframe] = useState('3M');

  const [amount, setAmount] = useState('1000');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('INR');

  const candles = useMemo(() => getSeries(selected, timeframe as '3M'), [selected, timeframe]);
  const selectedQuote = quotes.find((q) => q.symbol === selected);

  const indicators = useMemo(() => economicIndicators(), []);
  const fxEvents = useMemo(
    () =>
      queryEvents({ types: ['Interest Rate', 'Inflation', 'Central Bank Speech'] })
        .filter((e) => e.date >= new Date().toISOString().slice(0, 10))
        .slice(0, 8),
    [],
  );

  const converted = useMemo(() => {
    const n = Number(amount);
    return Number.isFinite(n) ? convert(n, from, to) : 0;
  }, [amount, from, to]);

  const inverseRate = useMemo(() => convert(1, to, from), [from, to]);

  return (
    <>
      <PageHeader
        eyebrow="Markets"
        title="Foreign Exchange"
        description="Major pairs, crosses and the dollar index, with a live converter and the policy backdrop that drives them."
      />

      <div className="space-y-3 p-3 sm:p-4">
        <div className="grid gap-3 xl:grid-cols-3">
          {/* Chart */}
          <Panel
            className="xl:col-span-2"
            title={`${selected} — ${selectedQuote?.name ?? ''}`}
            subtitle={selectedQuote ? `${formatNumber(selectedQuote.price, 4)} · ${formatPercent(selectedQuote.changePercent)}` : undefined}
            icon={<DollarSign className="h-3.5 w-3.5" />}
            actions={
              <Tabs
                variant="segmented"
                size="sm"
                layoutId="fx-tf"
                active={timeframe}
                onChange={setTimeframe}
                items={['1M', '3M', '6M', '1Y'].map((t) => ({ id: t, label: t }))}
              />
            }
            flush
          >
            <div className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] px-2 py-1.5">
              {pairs.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSelected(p)}
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors',
                    selected === p
                      ? 'bg-[var(--accent)] text-[#12141a]'
                      : 'text-[var(--text-tertiary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
            <PriceChart
              candles={candles}
              type="area"
              symbol={selected}
              height={300}
              indicators={{ volume: false, sma50: true, sma200: false }}
            />
          </Panel>

          {/* Converter */}
          <Panel title="Currency Converter" icon={<ArrowLeftRight className="h-3.5 w-3.5" />}>
            <div className="space-y-3">
              <Input
                label="Amount"
                type="number"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                sizeVariant="lg"
              />
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <Select
                  label="From"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                />
                <Button
                  size="icon"
                  variant="secondary"
                  aria-label="Swap currencies"
                  onClick={() => {
                    setFrom(to);
                    setTo(from);
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                </Button>
                <Select
                  label="To"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                />
              </div>

              <div className="rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3 text-center">
                <p className="label-xs">Converted amount</p>
                <p className="num mt-1 text-[22px] font-bold text-[var(--accent)]">
                  {converted.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{to}</p>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-[var(--text-tertiary)]">1 {from} =</span>
                  <span className="num font-semibold text-[var(--text-primary)]">
                    {convert(1, from, to).toFixed(4)} {to}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-tertiary)]">1 {to} =</span>
                  <span className="num font-semibold text-[var(--text-primary)]">
                    {inverseRate.toFixed(4)} {from}
                  </span>
                </div>
              </div>

              <p className="text-[10px] leading-relaxed text-[var(--text-tertiary)]">
                Cross rates are triangulated through the US dollar using the quoted pairs. Rates are
                simulated demo data and do not reflect live market pricing.
              </p>
            </div>
          </Panel>
        </div>

        {/* Pairs table */}
        <Panel title="Currency Pairs" subtitle={`${pairs.length} majors, crosses and indices`} flush>
          <QuoteTable
            symbols={pairs}
            columns={['symbol', 'name', 'price', 'change', 'changePercent', 'open', 'dayHigh', 'dayLow', 'weekHigh52', 'weekLow52', 'sparkline']}
            onRowClick={(q) => setSelected(q.symbol)}
          />
        </Panel>

        <div className="grid gap-3 lg:grid-cols-2">
          {/* Central bank rates */}
          <Panel title="Central Bank Policy Rates" icon={<Landmark className="h-3.5 w-3.5" />} flush>
            <table className="w-full text-[11.5px]">
              <thead className="bg-[var(--bg-panel-2)]">
                <tr className="border-b border-[var(--border-subtle)]">
                  <th className="label-xs px-2 py-1 text-left">Central Bank</th>
                  <th className="label-xs px-2 py-1 text-right">Policy Rate</th>
                  <th className="label-xs px-2 py-1 text-right">Change</th>
                  <th className="label-xs px-2 py-1 text-right">Updated</th>
                </tr>
              </thead>
              <tbody>
                {CENTRAL_BANKS.map((cb) => {
                  const ind = indicators.find((i) => i.name === cb.indicator && i.country === cb.country);
                  return (
                    <tr key={cb.bank} className="border-b border-[var(--border-subtle)] last:border-0">
                      <td className="px-2 py-1.5">
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden>{COUNTRY_FLAGS[cb.country]}</span>
                          <span className="font-medium text-[var(--text-primary)]">{cb.bank}</span>
                        </span>
                      </td>
                      <td className="num px-2 py-1.5 text-right font-semibold">{ind ? `${ind.value.toFixed(2)}%` : '—'}</td>
                      <td
                        className={cn(
                          'num px-2 py-1.5 text-right',
                          (ind?.change ?? 0) > 0 ? 'text-up' : (ind?.change ?? 0) < 0 ? 'text-down' : 'text-flat',
                        )}
                      >
                        {ind ? `${ind.change > 0 ? '+' : ''}${ind.change.toFixed(2)}` : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[10.5px] text-[var(--text-tertiary)]">
                        {ind ? formatDate(ind.updated) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="p-2.5 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
              Interest rate differentials are the dominant driver of currency direction over the medium
              term. Widening differentials in favour of a currency generally support it, subject to risk
              sentiment and the pace of policy change.
            </p>
          </Panel>

          {/* FX calendar */}
          <Panel title="FX-Relevant Calendar" icon={<CalendarDays className="h-3.5 w-3.5" />} bodyClassName="p-0">
            {fxEvents.map((e) => (
              <div key={e.id} className="flex items-start gap-2 border-b border-[var(--border-subtle)] p-2.5 last:border-0">
                <span className="mt-0.5" aria-hidden>{COUNTRY_FLAGS[e.country]}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-medium leading-snug text-[var(--text-primary)]">{e.name}</p>
                  <p className="mt-0.5 text-[9.5px] text-[var(--text-tertiary)]">
                    {formatDate(e.date)} {e.time} UTC · forecast {e.forecast ?? '—'} · previous {e.previous ?? '—'}
                  </p>
                </div>
                <Badge tone={e.importance === 'high' ? 'danger' : e.importance === 'medium' ? 'warning' : 'outline'} className="shrink-0">
                  {e.importance}
                </Badge>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </>
  );
}
