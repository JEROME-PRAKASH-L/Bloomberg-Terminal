'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useUiStore } from '@/lib/store/ui';
import { cn } from '@/lib/utils/cn';

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const TONES = {
  success: 'border-[color-mix(in_srgb,var(--up)_38%,transparent)] text-[var(--up)]',
  error: 'border-[color-mix(in_srgb,var(--down)_38%,transparent)] text-[var(--down)]',
  warning: 'border-amber-500/40 text-amber-400',
  info: 'border-[var(--border-strong)] text-[var(--accent)]',
};

/** Bottom-right toast stack. Announced politely to assistive technology. */
export function ToastHost() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[200] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      role="region"
      aria-live="polite"
      aria-label="Notifications"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = ICONS[t.variant];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 16, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={cn(
                'pointer-events-auto flex items-start gap-2.5 rounded-md border bg-[var(--bg-elevated)] p-3',
                'shadow-[var(--shadow-float)]',
                TONES[t.variant],
              )}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-tertiary)]">
                    {t.description}
                  </p>
                )}
                {t.action && (
                  <Link
                    href={t.action.href}
                    onClick={() => dismiss(t.id)}
                    className="mt-1.5 inline-block text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    {t.action.label} →
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="shrink-0 rounded p-0.5 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
