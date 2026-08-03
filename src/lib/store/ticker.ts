'use client';

/**
 * Live tick simulator.
 *
 * The deterministic engine gives every symbol a stable session close. This
 * store layers a mean-reverting random walk on top of that close, *client-side
 * only*, so prices move like a live feed without ever breaking SSR parity.
 *
 * A single interval drives every subscriber. Components read prices through
 * `useLivePrice`/`useLiveQuote`, so a table of 200 rows costs one timer, not
 * two hundred.
 */

import { create } from 'zustand';
import type { Quote } from '@/types/market';
import { getQuote } from '@/lib/market/quotes';
import { getAsset } from '@/lib/market/universe';

export interface LiveTick {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  /** Direction of the most recent tick — drives the flash animation. */
  direction: 'up' | 'down' | 'flat';
  updatedAt: number;
}

interface TickerState {
  ticks: Record<string, LiveTick>;
  running: boolean;
  intervalMs: number;
  subscribed: Set<string>;
  /** Incremented on every tick so subscribers can cheaply detect change. */
  epoch: number;

  start: () => void;
  stop: () => void;
  setIntervalMs: (ms: number) => void;
  subscribe: (symbols: string[]) => void;
  tickOnce: () => void;
}

let timer: ReturnType<typeof setInterval> | null = null;
/** Callbacks invoked after every tick — used by alert evaluation. */
const listeners = new Set<() => void>();

export function onTick(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const DEFAULT_INTERVAL = Number(process.env.NEXT_PUBLIC_TICK_INTERVAL_MS ?? 2500);

export const useTickerStore = create<TickerState>((set, get) => ({
  ticks: {},
  running: false,
  intervalMs: Number.isFinite(DEFAULT_INTERVAL) ? DEFAULT_INTERVAL : 2500,
  subscribed: new Set<string>(),
  epoch: 0,

  start() {
    if (get().running || typeof window === 'undefined') return;
    set({ running: true });
    timer = setInterval(() => get().tickOnce(), get().intervalMs);
  },

  stop() {
    if (timer) clearInterval(timer);
    timer = null;
    set({ running: false });
  },

  setIntervalMs(ms) {
    set({ intervalMs: ms });
    if (get().running) {
      get().stop();
      get().start();
    }
  },

  subscribe(symbols) {
    const current = get().subscribed;
    let changed = false;
    for (const s of symbols) {
      const upper = s.toUpperCase();
      if (!current.has(upper) && getAsset(upper)) {
        current.add(upper);
        changed = true;
      }
    }
    if (changed) set({ subscribed: new Set(current) });
  },

  tickOnce() {
    const { subscribed, ticks } = get();
    if (!subscribed.size) return;

    const next: Record<string, LiveTick> = { ...ticks };
    const now = Date.now();

    for (const symbol of subscribed) {
      const asset = getAsset(symbol);
      if (!asset) continue;
      const base = getQuote(symbol);
      const prev = next[symbol];
      const last = prev?.price ?? base.price;

      // Per-tick volatility scaled from the annualised figure. Assumes ~5,000
      // ticks per session, which produces visually plausible movement.
      const sigma = (asset.volatility / Math.sqrt(252)) / Math.sqrt(5000);
      const shock = gaussian() * sigma * 3.2;
      // Mean-revert gently towards the session close so prices do not drift.
      const pull = (base.price - last) / base.price * 0.06;
      const price = Math.max(1e-8, last * (1 + shock + pull));

      const rounded = roundToPrecision(price, base.price);
      const change = rounded - base.previousClose;
      const direction: LiveTick['direction'] =
        Math.abs(rounded - last) < 1e-12 ? 'flat' : rounded > last ? 'up' : 'down';

      next[symbol] = {
        symbol,
        price: rounded,
        change: Number(change.toFixed(6)),
        changePercent: Number(((change / base.previousClose) * 100).toFixed(2)),
        direction,
        updatedAt: now,
      };
    }

    set((s) => ({ ticks: next, epoch: s.epoch + 1 }));
    for (const fn of listeners) fn();
  },
}));

function gaussian(): number {
  const u1 = Math.max(Math.random(), 1e-12);
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function roundToPrecision(value: number, reference: number): number {
  const abs = Math.abs(reference);
  const decimals = abs >= 1000 ? 2 : abs >= 1 ? 2 : abs >= 0.01 ? 4 : 8;
  return Number(value.toFixed(decimals));
}

/**
 * Merge a base quote with its live tick. Returns the base quote untouched when
 * no tick has arrived, which is exactly what the server renders.
 */
export function mergeQuote(base: Quote, tick: LiveTick | undefined): Quote {
  if (!tick) return base;
  return {
    ...base,
    price: tick.price,
    change: tick.change,
    changePercent: tick.changePercent,
    dayHigh: Math.max(base.dayHigh, tick.price),
    dayLow: Math.min(base.dayLow, tick.price),
    updatedAt: tick.updatedAt,
  };
}
