'use client';

/**
 * Global search and command bar (⌘K).
 *
 * One input resolves three things at once: instruments (with live price and
 * change), navigation commands, and news/calendar entries. Results are grouped,
 * keyboard-navigable and ranked so an exact ticker always wins.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import * as Icons from 'lucide-react';
import { CalendarDays, CornerDownLeft, Newspaper, Search, TrendingUp } from 'lucide-react';
import { search as runSearch, type SearchResult } from '@/lib/market/search';
import { useUiStore } from '@/lib/store/ui';
import { useAuthStore } from '@/lib/store/auth';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useDebounced, useLiveQuotes } from '@/hooks/useMarketData';
import { cn } from '@/lib/utils/cn';
import { formatPercent, formatPrice } from '@/lib/utils/format';
import { ChangePill } from '@/components/market/PriceChange';

type IconName = keyof typeof Icons;

const KIND_LABEL: Record<SearchResult['kind'], string> = {
  asset: 'Instruments',
  command: 'Commands',
  news: 'News',
  event: 'Economic Events',
  page: 'Pages',
};

const KIND_ORDER: SearchResult['kind'][] = ['asset', 'command', 'news', 'event', 'page'];

export function CommandPalette() {
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const toast = useUiStore((s) => s.toast);
  const signOut = useAuthStore((s) => s.signOut);
  const trackRecent = useWorkspaceStore((s) => s.trackRecent);
  const recents = useWorkspaceStore((s) => s.recentSymbols);
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const debounced = useDebounced(query, 110);

  /**
   * Hover must not steal the keyboard selection. If the pointer happens to be
   * resting where results render, `mouseenter` fires without the user moving
   * the mouse — which would silently retarget Enter. Hover is therefore only
   * honoured once a genuine `mousemove` has occurred since the last keystroke.
   */
  const pointerActive = useRef(false);

  const results = useMemo(
    () => runSearch(debounced, { limit: 24, includeQuotes: false }),
    [debounced],
  );

  const assetSymbols = useMemo(
    () => results.filter((r) => r.kind === 'asset').map((r) => r.id),
    [results],
  );
  const liveQuotes = useLiveQuotes(assetSymbols);
  const quoteMap = useMemo(
    () => new Map(liveQuotes.map((q) => [q.symbol, q])),
    [liveQuotes],
  );

  const grouped = useMemo(() => {
    const map = new Map<SearchResult['kind'], SearchResult[]>();
    for (const r of results) {
      const list = map.get(r.kind) ?? [];
      list.push(r);
      map.set(r.kind, list);
    }
    return KIND_ORDER.filter((k) => map.has(k)).map((k) => ({ kind: k, items: map.get(k)! }));
  }, [results]);

  const flat = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  useEffect(() => {
    setActiveIndex(0);
    pointerActive.current = false;
  }, [debounced]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  function execute(result: SearchResult) {
    setOpen(false);
    if (result.action === 'toggle-theme') {
      toggleTheme();
      toast({ title: 'Theme switched', variant: 'info' });
      return;
    }
    if (result.action === 'logout') {
      void signOut().then(() => router.push('/login'));
      return;
    }
    if (result.kind === 'asset') trackRecent(result.id);
    router.push(result.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % Math.max(1, flat.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + flat.length) % Math.max(1, flat.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flat[activeIndex];
      if (target) execute(target);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    // Any navigation keystroke reasserts keyboard control over the selection.
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') pointerActive.current = false;
  }

  if (typeof document === 'undefined') return null;

  let runningIndex = -1;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[150] flex items-start justify-center px-4 pt-[8vh] sm:pt-[12vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 bg-[var(--bg-overlay)] backdrop-blur-[3px]"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command bar"
            initial={{ opacity: 0, scale: 0.98, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.99, y: -4 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-3.5 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Search instruments, news, economic events, or type a command…"
                aria-label="Search"
                aria-autocomplete="list"
                className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
              />
              <kbd className="shrink-0 rounded border border-[var(--border-default)] px-1.5 py-0.5 text-[9.5px] text-[var(--text-tertiary)]">
                ESC
              </kbd>
            </div>

            <div
              ref={listRef}
              className="max-h-[58vh] overflow-y-auto py-1.5"
              role="listbox"
              onMouseMove={() => {
                pointerActive.current = true;
              }}
            >
              {!query && recents.length > 0 && (
                <div className="mb-1">
                  <p className="label-xs px-3.5 py-1">Recently viewed</p>
                  <div className="flex flex-wrap gap-1.5 px-3.5 pb-2">
                    {recents.slice(0, 8).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          router.push(`/markets/${s}`);
                        }}
                        className="rounded border border-[var(--border-default)] bg-[var(--bg-panel-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!flat.length && (
                <div className="px-3.5 py-10 text-center">
                  <p className="text-[13px] font-medium text-[var(--text-secondary)]">No matches</p>
                  <p className="mt-1 text-[11.5px] text-[var(--text-tertiary)]">
                    Try a ticker like <span className="text-[var(--accent)]">AAPL</span> or{' '}
                    <span className="text-[var(--accent)]">RELIANCE</span>, or a command such as
                    &ldquo;generate report&rdquo;.
                  </p>
                </div>
              )}

              {grouped.map((group) => (
                <div key={group.kind} className="mb-1">
                  <p className="label-xs px-3.5 py-1">{KIND_LABEL[group.kind]}</p>
                  {group.items.map((item) => {
                    runningIndex += 1;
                    const index = runningIndex;
                    const active = index === activeIndex;
                    const quote = item.kind === 'asset' ? quoteMap.get(item.id) : undefined;
                    const Icon =
                      item.kind === 'command' && item.icon
                        ? ((Icons[item.icon as IconName] ?? Icons.Circle) as React.ComponentType<{
                            className?: string;
                          }>)
                        : item.kind === 'news'
                          ? Newspaper
                          : item.kind === 'event'
                            ? CalendarDays
                            : TrendingUp;

                    return (
                      <button
                        key={`${item.kind}-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        data-active={active}
                        onMouseEnter={() => {
                          if (pointerActive.current) setActiveIndex(index);
                        }}
                        onClick={() => execute(item)}
                        className={cn(
                          'flex w-full items-center gap-3 px-3.5 py-1.5 text-left transition-colors',
                          active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-hover)]',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-6 w-6 shrink-0 items-center justify-center rounded border',
                            active
                              ? 'border-[var(--accent-border)] text-[var(--accent)]'
                              : 'border-[var(--border-default)] text-[var(--text-tertiary)]',
                          )}
                        >
                          {item.flag && item.kind === 'asset' ? (
                            <span className="text-[11px]">{item.flag}</span>
                          ) : (
                            <Icon className="h-3.5 w-3.5" />
                          )}
                        </span>

                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="flex items-center gap-2">
                            <span
                              className={cn(
                                'truncate text-[12.5px] font-semibold',
                                active ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]',
                              )}
                            >
                              {item.title}
                            </span>
                            {item.assetType && (
                              <span className="shrink-0 rounded bg-[var(--bg-elevated)] px-1 text-[9px] font-semibold uppercase text-[var(--text-tertiary)]">
                                {item.assetType}
                              </span>
                            )}
                          </span>
                          <span className="truncate text-[11px] text-[var(--text-tertiary)]">
                            {item.subtitle}
                            {item.exchange ? ` · ${item.exchange}` : ''}
                          </span>
                        </span>

                        {quote && (
                          <span className="flex shrink-0 items-center gap-2">
                            <span className="num text-[12px] text-[var(--text-primary)]">
                              {formatPrice(quote.price, quote.currency)}
                            </span>
                            <ChangePill value={quote.changePercent} size="xs" />
                          </span>
                        )}

                        {active && (
                          <CornerDownLeft className="h-3 w-3 shrink-0 text-[var(--accent)]" aria-hidden />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-3.5 py-1.5 text-[10px] text-[var(--text-tertiary)]">
              <span className="flex items-center gap-3">
                <span>
                  <kbd className="rounded border border-[var(--border-default)] px-1">↑↓</kbd> navigate
                </span>
                <span>
                  <kbd className="rounded border border-[var(--border-default)] px-1">↵</kbd> open
                </span>
                <span>
                  <kbd className="rounded border border-[var(--border-default)] px-1">esc</kbd> close
                </span>
              </span>
              <span>{flat.length} results</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
