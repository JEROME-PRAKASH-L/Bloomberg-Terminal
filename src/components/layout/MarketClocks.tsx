'use client';

import { useEffect, useState } from 'react';
import { exchangeClocks, marketStatus, MARKET_STATUS_LABEL } from '@/lib/market/quotes';
import type { MarketStatus } from '@/types/market';
import { cn } from '@/lib/utils/cn';
import { Tooltip } from '@/components/ui/Tooltip';

const DOT: Record<MarketStatus, string> = {
  open: 'bg-[var(--up)]',
  pre: 'bg-amber-400',
  after: 'bg-sky-400',
  closed: 'bg-[var(--text-tertiary)]',
  holiday: 'bg-[var(--down)]',
};

/**
 * Live venue clocks. Rendered client-only (after mount) because market status
 * reads the wall clock — server output would immediately go stale.
 */
export function MarketClocks({ className }: { className?: string }) {
  const [clocks, setClocks] = useState<ReturnType<typeof exchangeClocks> | null>(null);
  const [times, setTimes] = useState<Record<string, string>>({});

  useEffect(() => {
    function update() {
      const next = exchangeClocks();
      setClocks(next);
      const t: Record<string, string> = {};
      for (const c of next) {
        t[c.exchange] = new Intl.DateTimeFormat('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: c.tz === 'UTC' ? 'UTC' : c.tz,
          hour12: false,
        }).format(new Date());
      }
      setTimes(t);
    }
    update();
    const id = setInterval(update, 15_000);
    return () => clearInterval(id);
  }, []);

  if (!clocks) return <div className={cn('h-4', className)} aria-hidden />;

  return (
    <div className={cn('items-center gap-3', className)} role="group" aria-label="Market sessions">
      {clocks.slice(0, 5).map((c) => (
        <Tooltip
          key={c.exchange}
          content={`${c.exchange} · ${MARKET_STATUS_LABEL[c.status]} · ${times[c.exchange]} local`}
        >
          <span className="flex items-center gap-1.5">
            <span className={cn('h-1.5 w-1.5 rounded-full', DOT[c.status], c.status === 'open' && 'pulse-dot')} />
            <span className="label-xs">{c.label}</span>
            <span className="num text-[10.5px] text-[var(--text-secondary)]">{times[c.exchange]}</span>
          </span>
        </Tooltip>
      ))}
    </div>
  );
}

/** Single-venue status pill used on asset pages. */
export function MarketStatusBadge({ exchange }: { exchange: string }) {
  const [status, setStatus] = useState<MarketStatus | null>(null);

  useEffect(() => {
    function update() {
      setStatus(marketStatus(exchange));
    }
    update();
    const id = setInterval(update, 20_000);
    return () => clearInterval(id);
  }, [exchange]);

  if (!status) return null;

  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border-default)] bg-[var(--bg-panel-2)] px-1.5 py-[2px] text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
      <span className={cn('h-1.5 w-1.5 rounded-full', DOT[status], status === 'open' && 'pulse-dot')} />
      {MARKET_STATUS_LABEL[status]}
    </span>
  );
}
