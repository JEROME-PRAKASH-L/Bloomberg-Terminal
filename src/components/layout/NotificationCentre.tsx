'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { BellOff, Check, CheckCheck, Settings2, Trash2 } from 'lucide-react';
import { useUiStore } from '@/lib/store/ui';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Tabs } from '@/components/ui/Tabs';
import { cn } from '@/lib/utils/cn';
import { formatRelativeTime } from '@/lib/utils/format';
import { useMounted } from '@/hooks/useMarketData';

const SEVERITY_BAR = {
  info: 'bg-sky-400',
  success: 'bg-[var(--up)]',
  warning: 'bg-amber-400',
  critical: 'bg-[var(--down)]',
};

/** Slide-down notification centre anchored under the bell in the topbar. */
export function NotificationCentre() {
  const open = useUiStore((s) => s.notificationsOpen);
  const setOpen = useUiStore((s) => s.setNotificationsOpen);
  const notifications = useWorkspaceStore((s) => s.notifications);
  const markRead = useWorkspaceStore((s) => s.markNotificationRead);
  const markAllRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const remove = useWorkspaceStore((s) => s.deleteNotification);
  const clearAll = useWorkspaceStore((s) => s.clearNotifications);
  const mounted = useMounted();
  const [tab, setTab] = useState('all');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    // Defer so the opening click does not immediately close it.
    const t = setTimeout(() => document.addEventListener('mousedown', onClick), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const filtered = tab === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.99 }}
          transition={{ duration: 0.14 }}
          className="absolute right-0 top-full z-50 mt-1.5 flex max-h-[70vh] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-[var(--shadow-float)]"
          role="dialog"
          aria-label="Notification centre"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
            <div>
              <h3 className="text-[12.5px] font-semibold text-[var(--text-primary)]">Notifications</h3>
              <p className="text-[10.5px] text-[var(--text-tertiary)]">
                {unreadCount} unread of {notifications.length}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={markAllRead}
                aria-label="Mark all as read"
                title="Mark all as read"
                disabled={!unreadCount}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={clearAll}
                aria-label="Clear all notifications"
                title="Clear all"
                disabled={!notifications.length}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Link
                href="/settings?tab=notifications"
                onClick={() => setOpen(false)}
                aria-label="Notification preferences"
                title="Preferences"
                className="rounded p-1.5 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="px-3 pt-1.5">
            <Tabs
              variant="segmented"
              size="sm"
              layoutId="notif-tabs"
              active={tab}
              onChange={setTab}
              items={[
                { id: 'all', label: 'All', count: notifications.length },
                { id: 'unread', label: 'Unread', count: unreadCount },
              ]}
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {!filtered.length ? (
              <EmptyState
                compact
                icon={<BellOff className="h-4 w-4" />}
                title={tab === 'unread' ? 'Nothing unread' : 'No notifications'}
                description="Alerts, portfolio updates and report completions appear here."
              />
            ) : (
              filtered.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    'group relative mb-1 flex gap-2 rounded border p-2 transition-colors',
                    n.read
                      ? 'border-transparent bg-transparent hover:bg-[var(--bg-hover)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel-2)]',
                  )}
                >
                  <span className={cn('mt-1 h-full w-[2px] shrink-0 rounded-full', SEVERITY_BAR[n.severity])} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          'text-[12px] leading-snug',
                          n.read ? 'text-[var(--text-secondary)]' : 'font-semibold text-[var(--text-primary)]',
                        )}
                      >
                        {n.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-[var(--text-tertiary)]">
                        {mounted ? formatRelativeTime(n.createdAt) : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-tertiary)]">{n.body}</p>
                    <div className="mt-1 flex items-center gap-2">
                      {n.href && (
                        <Link
                          href={n.href}
                          onClick={() => {
                            markRead(n.id);
                            setOpen(false);
                          }}
                          className="text-[10.5px] font-semibold text-[var(--accent)] hover:underline"
                        >
                          View
                        </Link>
                      )}
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markRead(n.id)}
                          className="flex items-center gap-0.5 text-[10.5px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                        >
                          <Check className="h-2.5 w-2.5" aria-hidden /> Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(n.id)}
                        className="ml-auto text-[10.5px] text-[var(--text-tertiary)] opacity-0 transition-opacity hover:text-[var(--down)] group-hover:opacity-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
