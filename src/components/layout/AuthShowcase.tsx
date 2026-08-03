'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Activity, TrendingDown, TrendingUp } from 'lucide-react';
import { marketBreadth, sentimentGauge, topGainers, topLosers } from '@/lib/market/quotes';
import { getSeries } from '@/lib/market/series';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { Sparkline, GaugeArc } from '@/components/charts/Sparkline';
import { ChangePill } from '@/components/market/PriceChange';
import { cn } from '@/lib/utils/cn';
import { formatPercent, formatPrice } from '@/lib/utils/format';

/**
 * Right-hand panel on the auth pages showing the real terminal running. Far
 * more persuasive than a static illustration — the prices actually move.
 */
export function AuthShowcase() {
  const indices = useLiveQuotes(['SPX', 'NDX', 'NIFTY', 'BTC']);
  const gainers = useMemo(() => topGainers({ limit: 4 }).map((q) => q.symbol), []);
  const losers = useMemo(() => topLosers({ limit: 4 }).map((q) => q.symbol), []);
  const gainerQuotes = useLiveQuotes(gainers);
  const loserQuotes = useLiveQuotes(losers);
  const breadth = useMemo(() => marketBreadth(), []);
  const gauge = useMemo(() => sentimentGauge(), []);

  return (
    <aside className="relative hidden w-[46%] max-w-[620px] shrink-0 overflow-hidden border-l border-[var(--border-subtle)] bg-[var(--bg-panel)] lg:block">
      <div className="absolute inset-0 grid-bg opacity-60" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--bg-base)]" aria-hidden />

      <div className="relative flex h-full flex-col justify-center gap-3 p-8">
        <div>
          <p className="label-xs mb-1">Live terminal preview</p>
          <h2 className="text-[19px] font-bold leading-tight text-[var(--text-primary)]">
            The market, exactly as your desk sees it
          </h2>
          <p className="mt-1.5 max-w-md text-[12px] leading-relaxed text-[var(--text-tertiary)]">
            Over a hundred instruments across seven asset classes, with live technicals, fundamentals,
            portfolio analytics and research reporting — all computed, never faked.
          </p>
        </div>

        {/* Indices */}
        <div className="grid grid-cols-2 gap-2">
          {indices.map((q) => (
            <div key={q.symbol} className="panel px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--text-primary)]">{q.symbol}</span>
                <ChangePill value={q.changePercent} size="xs" />
              </div>
              <p className="num mt-1 text-[15px] font-bold text-[var(--text-primary)]">
                {formatPrice(q.price, q.currency)}
              </p>
              <div className="mt-1">
                <Sparkline data={getSeries(q.symbol, '1M')} width={140} height={22} />
              </div>
            </div>
          ))}
        </div>

        {/* Movers */}
        <div className="grid grid-cols-2 gap-2">
          <div className="panel p-2.5">
            <p className="label-xs mb-1.5 flex items-center gap-1">
              <TrendingUp className="h-2.5 w-2.5 text-[var(--up)]" aria-hidden /> Top gainers
            </p>
            {gainerQuotes.map((q) => (
              <div key={q.symbol} className="flex items-center justify-between py-0.5">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">{q.symbol}</span>
                <span className="num text-[11px] font-semibold text-up">{formatPercent(q.changePercent)}</span>
              </div>
            ))}
          </div>
          <div className="panel p-2.5">
            <p className="label-xs mb-1.5 flex items-center gap-1">
              <TrendingDown className="h-2.5 w-2.5 text-[var(--down)]" aria-hidden /> Top losers
            </p>
            {loserQuotes.map((q) => (
              <div key={q.symbol} className="flex items-center justify-between py-0.5">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">{q.symbol}</span>
                <span className="num text-[11px] font-semibold text-down">{formatPercent(q.changePercent)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sentiment + breadth */}
        <div className="panel flex items-center gap-4 p-3">
          <GaugeArc value={gauge.score} label={gauge.label} size={106} strokeWidth={8} />
          <div className="min-w-0 flex-1">
            <p className="label-xs mb-1 flex items-center gap-1">
              <Activity className="h-2.5 w-2.5" aria-hidden /> Market internals
            </p>
            <div className="space-y-1 text-[11px]">
              <Row label="Advancing" value={String(breadth.advancers)} tone="up" />
              <Row label="Declining" value={String(breadth.decliners)} tone="down" />
              <Row label="52-week highs" value={String(breadth.newHighs)} tone="up" />
              <Row label="A/D ratio" value={String(breadth.advanceDeclineRatio)} />
            </div>
          </div>
        </div>

        <p className="text-[10px] text-[var(--text-tertiary)]">
          Simulated demo data — not for real trading.{' '}
          <Link href="/about" className="text-[var(--accent)] hover:underline">
            How the engine works →
          </Link>
        </p>
      </div>
    </aside>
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
