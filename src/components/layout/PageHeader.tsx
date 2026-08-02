'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';
import { DEMO_DATA_BADGE } from '@/lib/constants';
import { Badge } from '@/components/ui/Badge';

/** Consistent page masthead: title, description, actions and the demo badge. */
export function PageHeader({
  title,
  description,
  actions,
  children,
  className,
  showDemoBadge = true,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  showDemoBadge?: boolean;
  eyebrow?: string;
}) {
  return (
    <div
      className={cn(
        'sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/95 px-3 py-2.5 backdrop-blur sm:px-4',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {eyebrow && <p className="label-xs mb-0.5">{eyebrow}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-[16px] font-semibold tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            {showDemoBadge && (
              <Badge tone="warning" className="hidden sm:inline-flex">
                {DEMO_DATA_BADGE}
              </Badge>
            )}
          </div>
          {description && (
            <p className="mt-0.5 max-w-3xl text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{actions}</div>}
      </div>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}
