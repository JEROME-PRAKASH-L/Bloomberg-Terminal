'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export interface PanelProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
  /** Removes body padding — used when the child is a table or chart. */
  flush?: boolean;
  /** Makes the body scroll instead of the page. */
  scroll?: boolean;
  footer?: ReactNode;
  as?: 'section' | 'div' | 'article';
}

/**
 * The fundamental container of the terminal. Every widget, table block and
 * chart card is a Panel, which is what gives the interface its consistent
 * rhythm at high information density.
 */
export function Panel({
  title,
  subtitle,
  actions,
  icon,
  children,
  className,
  bodyClassName,
  headerClassName,
  flush,
  scroll,
  footer,
  as: Tag = 'section',
}: PanelProps) {
  return (
    <Tag className={cn('panel flex min-h-0 flex-col overflow-hidden', className)}>
      {(title || actions) && (
        <header
          className={cn(
            'flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-3 py-2',
            headerClassName,
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            {icon && <span className="shrink-0 text-[var(--accent)]">{icon}</span>}
            <div className="min-w-0">
              {title && (
                <h2 className="truncate text-[12px] font-semibold tracking-wide text-[var(--text-primary)]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="truncate text-[10.5px] text-[var(--text-tertiary)]">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
        </header>
      )}
      <div
        className={cn(
          'min-h-0 flex-1',
          !flush && 'p-3',
          scroll && 'overflow-y-auto',
          bodyClassName,
        )}
      >
        {children}
      </div>
      {footer && (
        <footer className="shrink-0 border-t border-[var(--border-subtle)] px-3 py-1.5">
          {footer}
        </footer>
      )}
    </Tag>
  );
}

export function PanelGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn('grid gap-3', className)}>{children}</div>;
}
