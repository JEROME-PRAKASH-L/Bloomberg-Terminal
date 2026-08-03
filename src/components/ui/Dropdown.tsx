'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface DropdownItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  onSelect?: () => void;
  href?: string;
  destructive?: boolean;
  disabled?: boolean;
  separatorBefore?: boolean;
  checked?: boolean;
}

export function Dropdown({
  trigger,
  items,
  align = 'right',
  className,
  menuClassName,
  label,
}: {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  className?: string;
  menuClassName?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center"
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -2 }}
            transition={{ duration: 0.12 }}
            className={cn(
              'absolute z-50 mt-1 min-w-[190px] overflow-hidden rounded-md border border-[var(--border-default)]',
              'bg-[var(--bg-elevated)] py-1 shadow-[var(--shadow-float)]',
              align === 'right' ? 'right-0' : 'left-0',
              menuClassName,
            )}
          >
            {items.map((item) => (
              <div key={item.id}>
                {item.separatorBefore && (
                  <div className="my-1 h-px bg-[var(--border-subtle)]" role="separator" />
                )}
                <button
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    item.onSelect?.();
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] transition-colors',
                    'hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:pointer-events-none',
                    item.destructive
                      ? 'text-[var(--down)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.checked && <Check className="h-3 w-3 shrink-0 text-[var(--accent)]" aria-hidden />}
                </button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A compact select rendered as a dropdown, for terminal-style filter bars. */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
  className,
  allowEmpty,
  emptyLabel = 'All',
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  className?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  const all = allowEmpty ? [{ value: '', label: emptyLabel }, ...options] : options;
  const current = all.find((o) => o.value === value);

  return (
    <Dropdown
      className={className}
      label={label}
      trigger={
        <span
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded border border-[var(--border-default)]',
            'bg-[var(--bg-panel-2)] px-2 text-[11.5px] text-[var(--text-secondary)]',
            'transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
          )}
        >
          <span className="label-xs">{label}</span>
          <span className="font-medium text-[var(--text-primary)]">{current?.label ?? emptyLabel}</span>
          <ChevronDown className="h-3 w-3 opacity-60" aria-hidden />
        </span>
      }
      items={all.map((o) => ({
        id: o.value || '__empty',
        label: o.label,
        checked: o.value === value,
        onSelect: () => onChange(o.value),
      }))}
    />
  );
}
