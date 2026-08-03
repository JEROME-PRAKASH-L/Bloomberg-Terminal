'use client';

/**
 * Client hooks for live market data.
 *
 * These subscribe symbols to the shared tick loop and return merged quotes.
 * Because the base quote is deterministic, the first client render matches the
 * server exactly; ticks only apply once the loop starts after mount.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Quote } from '@/types/market';
import { getQuote, getQuotes } from '@/lib/market/quotes';
import { mergeQuote, useTickerStore, type LiveTick } from '@/lib/store/ticker';

/** True once React has hydrated — used to gate wall-clock-dependent UI. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

/** Subscribe a set of symbols to the tick loop for the component's lifetime. */
export function useSubscribe(symbols: string[]): void {
  const subscribe = useTickerStore((s) => s.subscribe);
  const key = symbols.join(',');
  useEffect(() => {
    if (!symbols.length) return;
    subscribe(symbols);
    // `key` intentionally drives the effect so identical arrays do not re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, subscribe]);
}

/** A single live quote. */
export function useLiveQuote(symbol: string): Quote {
  useSubscribe([symbol]);
  const tick = useTickerStore((s) => s.ticks[symbol.toUpperCase()]);
  const base = useMemo(() => getQuote(symbol), [symbol]);
  return useMemo(() => mergeQuote(base, tick), [base, tick]);
}

/** Many live quotes at once, in the order requested. */
export function useLiveQuotes(symbols: string[]): Quote[] {
  useSubscribe(symbols);
  const ticks = useTickerStore((s) => s.ticks);
  const key = symbols.join(',');
  const base = useMemo(() => getQuotes(symbols), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => base.map((q) => mergeQuote(q, ticks[q.symbol])), [base, ticks]);
}

/** Raw tick for a symbol — used by flash animations. */
export function useTick(symbol: string): LiveTick | undefined {
  return useTickerStore((s) => s.ticks[symbol.toUpperCase()]);
}

/**
 * Flash class for a price cell: green background on an uptick, red on a
 * downtick, cleared after the animation completes.
 */
export function useFlash(value: number): string {
  const previous = useRef(value);
  const [flash, setFlash] = useState<'' | 'flash-up' | 'flash-down'>('');

  useEffect(() => {
    if (previous.current === value) return;
    const dir = value > previous.current ? 'flash-up' : 'flash-down';
    previous.current = value;
    setFlash(dir);
    const t = setTimeout(() => setFlash(''), 640);
    return () => clearTimeout(t);
  }, [value]);

  return flash;
}

/** Debounce any fast-changing value — search boxes, filter sliders. */
export function useDebounced<T>(value: T, delay = 220): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** Tailwind-free media query hook for responsive behaviour in JS. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [query]);
  return matches;
}

/** Persist a value to localStorage with SSR-safe hydration. */
export function useLocalStorage<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw != null) setValue(JSON.parse(raw) as T);
    } catch {
      /* ignore malformed entries */
    }
  }, [key]);

  const set = (v: T) => {
    setValue(v);
    try {
      window.localStorage.setItem(key, JSON.stringify(v));
    } catch {
      /* storage may be unavailable in private mode */
    }
  };

  return [value, set];
}

/** Ticking wall clock, refreshed every second. Client-only by construction. */
export function useClock(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}
