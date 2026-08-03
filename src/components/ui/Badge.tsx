'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'up'
  | 'down'
  | 'info'
  | 'warning'
  | 'danger'
  | 'success'
  | 'outline';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]',
  up: 'bg-[var(--up-soft)] text-[var(--up)] border-[color-mix(in_srgb,var(--up)_32%,transparent)]',
  down: 'bg-[var(--down-soft)] text-[var(--down)] border-[color-mix(in_srgb,var(--down)_32%,transparent)]',
  info: 'bg-sky-500/12 text-sky-400 border-sky-500/30',
  warning: 'bg-amber-500/12 text-amber-400 border-amber-500/30',
  danger: 'bg-[var(--down-soft)] text-[var(--down)] border-[color-mix(in_srgb,var(--down)_32%,transparent)]',
  success: 'bg-[var(--up-soft)] text-[var(--up)] border-[color-mix(in_srgb,var(--up)_32%,transparent)]',
  outline: 'bg-transparent text-[var(--text-tertiary)] border-[var(--border-default)]',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
  dot,
  title,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  dot?: boolean;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded border px-1.5 py-[1px] text-[10px] font-semibold uppercase tracking-wide',
        TONES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
