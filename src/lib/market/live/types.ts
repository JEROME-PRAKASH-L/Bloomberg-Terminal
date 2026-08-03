/**
 * Live market data — shared shapes.
 *
 * The deterministic engine remains the baseline: it renders on the server, it
 * never fails, and it covers every instrument. Live data is an *overlay* — when
 * a provider answers, its figures replace the simulated ones for that symbol;
 * when it does not, the simulated figure stands. Nothing in the product breaks
 * when the network does.
 */

/** A normalised quote from any provider, in the instrument's own currency. */
export interface LiveQuote {
  /** Universe symbol, not the provider's symbol. */
  symbol: string;
  price: number;
  previousClose: number | null;
  open: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  weekHigh52: number | null;
  weekLow52: number | null;
  volume: number | null;
  currency: string | null;
  /** Epoch ms reported by the provider, or fetch time when absent. */
  asOf: number;
  provider: ProviderName;
}

export type ProviderName = 'yahoo' | 'coingecko' | 'frankfurter' | 'finnhub';

/** Where a quote's numbers came from, surfaced through the API and the UI. */
export type QuoteSource = 'live' | 'simulated';

export interface ProviderOutcome {
  quotes: Map<string, LiveQuote>;
  /** Providers that were attempted and failed, for diagnostics. */
  errors: { provider: ProviderName; message: string }[];
}

export const LIVE_ENABLED = process.env.MARKET_DATA_LIVE !== 'off';

/**
 * Hard ceiling on any single upstream request, so a slow provider cannot hang a
 * route. Generous enough to absorb the first TLS handshake after a cold start —
 * a tighter budget made the very first request of a deployment fall back to
 * simulated figures, which is the one request most likely to be seen.
 */
export const PROVIDER_TIMEOUT_MS = Number(process.env.MARKET_DATA_TIMEOUT_MS ?? 8000);
