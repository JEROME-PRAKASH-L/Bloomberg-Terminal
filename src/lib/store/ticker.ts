'use client';

/**
 * Live price loop.
 *
 * Two layers, in order of authority:
 *
 *   1. **Anchors.** After mount the store polls `/api/market/quotes`, which
 *      overlays real provider data onto the simulated baseline. Whatever it
 *      returns becomes the anchor for that symbol.
 *   2. **Tick walk.** Between polls a mean-reverting random walk moves the
 *      price around its anchor, so the tape animates at a readable cadence
 *      instead of stepping once every poll.
 *
 * Polling starts only after mount, so the server still renders the
 * deterministic figure and hydration stays byte-identical. When a symbol has no
 * live counterpart — or the network is down — its anchor is the simulated
 * close, which is exactly the previous behaviour.
 *
 * A single interval drives every subscriber. Components read prices through
 * `useLivePrice`/`useLiveQuote`, so a table of 200 rows costs one timer, not
 * two hundred.
 */

import { create } from 'zustand';
import type { Quote } from '@/types/market';
import { getQuote } from '@/lib/market/quotes';
import { getAsset } from '@/lib/market/universe';
import { roundPrice } from '@/lib/market/precision';

export interface LiveTick {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  /** Direction of the most recent tick — drives the flash animation. */
  direction: 'up' | 'down' | 'flat';
  updatedAt: number;
  /** Carried from the anchor so the UI can label the row live or simulated. */
  source: 'live' | 'simulated';
  provider?: string | null;
}

/** A real quote pulled from the API, used as the centre of the tick walk. */
export interface PriceAnchor {
  price: number;
  previousClose: number;
  source: 'live' | 'simulated';
  provider?: string | null;
  /** Epoch ms the provider reported the price. */
  asOf: number;
}

interface TickerState {
  ticks: Record<string, LiveTick>;
  anchors: Record<string, PriceAnchor>;
  running: boolean;
  intervalMs: number;
  subscribed: Set<string>;
  /** Incremented on every tick so subscribers can cheaply detect change. */
  epoch: number;
  /** True once at least one anchor poll has resolved. */
  liveReady: boolean;
  /** Last poll error, surfaced as a soft indicator rather than a failure. */
  liveError: string | null;

  start: () => void;
  stop: () => void;
  setIntervalMs: (ms: number) => void;
  subscribe: (symbols: string[]) => void;
  tickOnce: () => void;
  refreshAnchors: () => Promise<void>;
}

let timer: ReturnType<typeof setInterval> | null = null;
let anchorTimer: ReturnType<typeof setInterval> | null = null;
let coalesceTimer: ReturnType<typeof setTimeout> | null = null;
/** Guards against overlapping polls when a refresh outlives its interval. */
let refreshInFlight = false;

/**
 * Widgets mount independently and each one subscribes its own symbols, so a
 * dashboard produces a burst of `subscribe` calls within a few hundred
 * milliseconds. Refreshing on each would fire ten near-identical requests and
 * burn provider quota; coalescing collapses the burst into one poll covering
 * every symbol the page ended up needing.
 */
const COALESCE_MS = 400;
/** Callbacks invoked after every tick — used by alert evaluation. */
const listeners = new Set<() => void>();

export function onTick(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const DEFAULT_INTERVAL = Number(process.env.NEXT_PUBLIC_TICK_INTERVAL_MS ?? 2500);

/**
 * How often to re-pull real prices. Providers are rate-limited and the server
 * caches for ~20s, so polling faster would spend quota without gaining freshness.
 */
const ANCHOR_INTERVAL_MS = Number(process.env.NEXT_PUBLIC_LIVE_REFRESH_MS ?? 30_000);

/** Cap the query string so a large watchlist cannot produce an oversized URL. */
const MAX_SYMBOLS_PER_POLL = 40;

export const useTickerStore = create<TickerState>((set, get) => ({
  ticks: {},
  anchors: {},
  running: false,
  intervalMs: Number.isFinite(DEFAULT_INTERVAL) ? DEFAULT_INTERVAL : 2500,
  subscribed: new Set<string>(),
  epoch: 0,
  liveReady: false,
  liveError: null,

  start() {
    if (get().running || typeof window === 'undefined') return;
    set({ running: true });
    timer = setInterval(() => get().tickOnce(), get().intervalMs);
    // Pull real prices immediately, then on a slower cadence than the tick walk.
    void get().refreshAnchors();
    anchorTimer = setInterval(() => void get().refreshAnchors(), ANCHOR_INTERVAL_MS);
  },

  stop() {
    if (timer) clearInterval(timer);
    if (anchorTimer) clearInterval(anchorTimer);
    if (coalesceTimer) clearTimeout(coalesceTimer);
    timer = null;
    anchorTimer = null;
    coalesceTimer = null;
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
    if (changed) {
      set({ subscribed: new Set(current) });
      // Newly-watched symbols should show a real price without waiting a full
      // poll interval — but only once the burst of mounts has settled.
      if (get().running) {
        if (coalesceTimer) clearTimeout(coalesceTimer);
        coalesceTimer = setTimeout(() => {
          coalesceTimer = null;
          void get().refreshAnchors();
        }, COALESCE_MS);
      }
    }
  },

  async refreshAnchors() {
    if (typeof window === 'undefined') return;
    // An in-flight poll already covers every subscribed symbol; a second one
    // would duplicate it and race to write the same anchors.
    if (refreshInFlight) return;

    const symbols = [...get().subscribed];
    if (!symbols.length) return;

    // Most-recently subscribed symbols are the ones on screen.
    const batch = symbols.slice(-MAX_SYMBOLS_PER_POLL);

    refreshInFlight = true;
    try {
      const response = await fetch(`/api/market/quotes?symbols=${encodeURIComponent(batch.join(','))}`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const body = (await response.json()) as {
        data: {
          symbol: string;
          price: number;
          previousClose: number;
          source?: 'live' | 'simulated';
          provider?: string | null;
          updatedAt: number;
        }[];
      };

      const next: Record<string, PriceAnchor> = { ...get().anchors };
      for (const row of body.data ?? []) {
        if (!Number.isFinite(row.price) || row.price <= 0) continue;
        next[row.symbol.toUpperCase()] = {
          price: row.price,
          previousClose: row.previousClose,
          source: row.source ?? 'simulated',
          provider: row.provider ?? null,
          asOf: row.updatedAt,
        };
      }
      set({ anchors: next, liveReady: true, liveError: null });
    } catch (error) {
      // A failed poll leaves the previous anchors in place — a price from the
      // last cycle is better than snapping back to the simulated close.
      set({ liveError: error instanceof Error ? error.message : 'refresh failed' });
    } finally {
      refreshInFlight = false;
    }
  },

  tickOnce() {
    const { subscribed, ticks, anchors } = get();
    if (!subscribed.size) return;

    const next: Record<string, LiveTick> = { ...ticks };
    const now = Date.now();

    for (const symbol of subscribed) {
      const asset = getAsset(symbol);
      if (!asset) continue;
      const simulated = getQuote(symbol);
      const anchor = anchors[symbol];

      // The anchor is the truth the walk orbits: a real price when a provider
      // supplied one, the simulated close otherwise.
      const centre = anchor?.price ?? simulated.price;
      const previousClose = anchor?.previousClose ?? simulated.previousClose;

      const prev = next[symbol];
      const last = prev?.price ?? centre;

      // Per-tick volatility scaled from the annualised figure. Assumes ~5,000
      // ticks per session, which produces visually plausible movement.
      const sigma = (asset.volatility / Math.sqrt(252)) / Math.sqrt(5000);
      const shock = gaussian() * sigma * 3.2;
      // Mean-revert gently towards the anchor so prices never drift away from it.
      const pull = ((centre - last) / centre) * 0.06;
      const price = Math.max(1e-8, last * (1 + shock + pull));

      const rounded = roundPrice(symbol, price, centre);
      const change = rounded - previousClose;
      const direction: LiveTick['direction'] =
        Math.abs(rounded - last) < 1e-12 ? 'flat' : rounded > last ? 'up' : 'down';

      next[symbol] = {
        symbol,
        price: rounded,
        change: Number(change.toFixed(6)),
        changePercent: previousClose ? Number(((change / previousClose) * 100).toFixed(2)) : 0,
        direction,
        updatedAt: now,
        source: anchor?.source ?? 'simulated',
        provider: anchor?.provider ?? null,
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

/**
 * Merge a base quote with its live tick. Returns the base quote untouched when
 * no tick has arrived, which is exactly what the server renders.
 *
 * Figures derived from price are recomputed here for the same reason the server
 * recomputes them: a moved price beside a stale market cap or P/E is an
 * internal contradiction the reader can spot by dividing two columns.
 */
export function mergeQuote(base: Quote, tick: LiveTick | undefined): Quote {
  if (!tick) return base;

  const asset = getAsset(base.symbol);
  const shares = asset && asset.basePrice > 0 ? asset.marketCap / asset.basePrice : 0;

  return {
    ...base,
    price: tick.price,
    change: tick.change,
    changePercent: tick.changePercent,
    dayHigh: Math.max(base.dayHigh, tick.price),
    dayLow: Math.min(base.dayLow, tick.price),
    weekHigh52: Math.max(base.weekHigh52, tick.price),
    weekLow52: Math.min(base.weekLow52, tick.price),
    marketCap: shares > 0 ? Math.round(shares * tick.price) : base.marketCap,
    peRatio: base.eps && base.eps > 0 ? Number((tick.price / base.eps).toFixed(1)) : null,
    updatedAt: tick.updatedAt,
    source: tick.source,
    provider: tick.provider ?? null,
  };
}
