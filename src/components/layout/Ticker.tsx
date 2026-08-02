'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { X } from 'lucide-react';
import { TICKER_SYMBOLS } from '@/lib/market/universe';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { useUiStore } from '@/lib/store/ui';
import { formatPercent, formatPrice } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

/**
 * Bottom scrolling tape. The track is duplicated and translated -50% so the
 * loop is seamless; hovering pauses it via CSS so a symbol can be clicked.
 */
export function Ticker({ symbols = TICKER_SYMBOLS }: { symbols?: string[] }) {
  const visible = useUiStore((s) => s.tickerVisible);
  const toggle = useUiStore((s) => s.toggleTicker);
  const quotes = useLiveQuotes(symbols);

  const track = useMemo(() => [...quotes, ...quotes], [quotes]);

  if (!visible) return null;

  return (
    <div className="relative z-30 flex h-7 shrink-0 items-center overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <span className="z-10 flex h-full shrink-0 items-center gap-1.5 border-r border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--up)] pulse-dot" />
        <span className="label-xs">Live Tape</span>
      </span>

      <div className="relative flex-1 overflow-hidden">
        <div className="ticker-track flex w-max items-center" role="marquee" aria-label="Market ticker">
          {track.map((q, i) => (
            <Link
              key={`${q.symbol}-${i}`}
              href={`/markets/${q.symbol}`}
              className="flex shrink-0 items-center gap-1.5 border-r border-[var(--border-subtle)] px-3 transition-colors hover:bg-[var(--bg-hover)]"
            >
              <span className="text-[11px] font-bold text-[var(--text-primary)]">{q.symbol}</span>
              <span className="num text-[11px] text-[var(--text-secondary)]">
                {formatPrice(q.price, q.currency)}
              </span>
              <span
                className={cn(
                  'num text-[11px] font-semibold',
                  q.changePercent > 0 ? 'text-up' : q.changePercent < 0 ? 'text-down' : 'text-flat',
                )}
              >
                {formatPercent(q.changePercent)}
              </span>
            </Link>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[var(--bg-panel)] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--bg-panel)] to-transparent" />
      </div>

      <button
        type="button"
        onClick={toggle}
        aria-label="Hide market ticker"
        className="z-10 flex h-full shrink-0 items-center border-l border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <X className="h-3 w-3" aria-hidden />
      </button>
    </div>
  );
}
