'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export interface TabItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  count?: number;
  disabled?: boolean;
}

export function Tabs({
  items,
  active,
  onChange,
  className,
  variant = 'underline',
  size = 'md',
  layoutId = 'tab-indicator',
}: {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
  variant?: 'underline' | 'pill' | 'segmented';
  size?: 'sm' | 'md';
  layoutId?: string;
}) {
  const pad = size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]';

  if (variant === 'segmented') {
    return (
      <div
        role="tablist"
        className={cn(
          'inline-flex items-center gap-0.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-panel-2)] p-0.5',
          className,
        )}
      >
        {items.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={active === item.id}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative rounded font-medium transition-colors disabled:opacity-40',
              pad,
              active === item.id
                ? 'text-[#12141a]'
                : 'text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
            )}
          >
            {active === item.id && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded bg-[var(--accent)]"
                transition={{ type: 'spring', stiffness: 480, damping: 38 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {item.icon}
              {item.label}
              {item.count != null && (
                <span className="opacity-60">({item.count})</span>
              )}
            </span>
          </button>
        ))}
      </div>
    );
  }

  if (variant === 'pill') {
    return (
      <div role="tablist" className={cn('flex flex-wrap items-center gap-1.5', className)}>
        {items.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={active === item.id}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={cn(
              'rounded-full border font-medium transition-all disabled:opacity-40',
              pad,
              active === item.id
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
            )}
          >
            <span className="flex items-center gap-1.5">
              {item.icon}
              {item.label}
              {item.count != null && <span className="opacity-60">{item.count}</span>}
            </span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={cn(
        'flex items-center gap-0.5 overflow-x-auto border-b border-[var(--border-subtle)] scrollbar-none',
        className,
      )}
    >
      {items.map((item) => (
        <button
          key={item.id}
          role="tab"
          aria-selected={active === item.id}
          disabled={item.disabled}
          onClick={() => onChange(item.id)}
          className={cn(
            'relative shrink-0 font-medium transition-colors disabled:opacity-40',
            pad,
            active === item.id
              ? 'text-[var(--text-primary)]'
              : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]',
          )}
        >
          <span className="flex items-center gap-1.5">
            {item.icon}
            {item.label}
            {item.count != null && (
              <span className="rounded bg-[var(--bg-elevated)] px-1 text-[10px]">{item.count}</span>
            )}
          </span>
          {active === item.id && (
            <motion.span
              layoutId={layoutId}
              className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--accent)]"
              transition={{ type: 'spring', stiffness: 480, damping: 38 }}
            />
          )}
        </button>
      ))}
    </div>
  );
}
