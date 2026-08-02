'use client';

import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';

export function Tooltip({
  content,
  children,
  side = 'top',
  className,
  delay = 220,
}: {
  content: ReactNode;
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  delay?: number;
}) {
  const [open, setOpen] = useState(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
    left: 'right-full top-1/2 -translate-y-1/2 mr-1.5',
    right: 'left-full top-1/2 -translate-y-1/2 ml-1.5',
  };

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => {
        timer = setTimeout(() => setOpen(true), delay);
      }}
      onMouseLeave={() => {
        clearTimeout(timer);
        setOpen(false);
      }}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      <AnimatePresence>
        {open && content && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.1 }}
            className={cn(
              'pointer-events-none absolute z-[80] w-max max-w-[260px] rounded border border-[var(--border-strong)]',
              'bg-[var(--bg-elevated)] px-2 py-1 text-[11px] leading-snug text-[var(--text-primary)]',
              'shadow-[var(--shadow-float)]',
              positions[side],
              className,
            )}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
