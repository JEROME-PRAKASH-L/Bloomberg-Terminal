'use client';

import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { formatChange, formatPercent, trendOf } from '@/lib/utils/format';

/** Directional colour class for any numeric delta. */
export function trendClass(value: number | null | undefined): string {
  const t = trendOf(value);
  return t === 'up' ? 'text-up' : t === 'down' ? 'text-down' : 'text-flat';
}

export function PriceChange({
  change,
  changePercent,
  currency,
  showIcon = true,
  showAbsolute = true,
  className,
  size = 'sm',
}: {
  change?: number | null;
  changePercent?: number | null;
  currency?: string;
  showIcon?: boolean;
  showAbsolute?: boolean;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const primary = changePercent ?? change ?? 0;
  const t = trendOf(primary);
  const Icon = t === 'up' ? ArrowUpRight : t === 'down' ? ArrowDownRight : Minus;
  const sizes = {
    xs: 'text-[10.5px] gap-0.5',
    sm: 'text-[12px] gap-1',
    md: 'text-[13px] gap-1',
    lg: 'text-[15px] gap-1.5 font-semibold',
  };

  return (
    <span className={cn('num inline-flex items-center', sizes[size], trendClass(primary), className)}>
      {showIcon && <Icon className={cn(size === 'lg' ? 'h-4 w-4' : 'h-3 w-3')} aria-hidden />}
      {showAbsolute && change != null && <span>{formatChange(change, currency)}</span>}
      {changePercent != null && (
        <span className={showAbsolute && change != null ? 'opacity-90' : undefined}>
          {showAbsolute && change != null ? `(${formatPercent(changePercent)})` : formatPercent(changePercent)}
        </span>
      )}
    </span>
  );
}

/** Compact percentage pill used inside dense tables and heat maps. */
export function ChangePill({
  value,
  className,
  size = 'sm',
}: {
  value: number;
  className?: string;
  size?: 'xs' | 'sm';
}) {
  const t = trendOf(value);
  return (
    <span
      className={cn(
        'num inline-flex items-center justify-center rounded font-semibold',
        size === 'xs' ? 'px-1 py-[1px] text-[10px]' : 'px-1.5 py-[2px] text-[11px]',
        t === 'up' && 'bg-up-soft text-up',
        t === 'down' && 'bg-down-soft text-down',
        t === 'flat' && 'bg-[var(--bg-elevated)] text-flat',
        className,
      )}
    >
      {formatPercent(value)}
    </span>
  );
}
