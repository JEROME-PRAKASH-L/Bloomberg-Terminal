/**
 * Universe symbol → provider symbol mapping.
 *
 * The universe uses clean, display-oriented tickers (`NIFTY`, `XAUUSD`,
 * `US10Y`). Providers use their own conventions (`^NSEI`, `GC=F`, `^TNX`), and
 * they disagree with each other. Everything that translates between the two
 * lives here so an adapter never has to guess.
 *
 * A symbol absent from these maps simply has no live counterpart and keeps its
 * simulated figures.
 */

import { getAsset } from '../universe';

/* -------------------------------------------------------------------------- */
/*                                    Yahoo                                    */
/* -------------------------------------------------------------------------- */

/** Symbols whose Yahoo ticker is not derivable from the universe symbol. */
const YAHOO_OVERRIDES: Record<string, string> = {
  // US equities with punctuation differences
  'BRK.B': 'BRK-B',

  // Indices
  SPX: '^GSPC',
  NDX: '^NDX',
  DJI: '^DJI',
  RUT: '^RUT',
  VIX: '^VIX',
  NIFTY: '^NSEI',
  SENSEX: '^BSESN',
  BANKNIFTY: '^NSEBANK',
  FTSE: '^FTSE',
  DAX: '^GDAXI',
  N225: '^N225',
  HSI: '^HSI',
  CAC: '^FCHI',
  STOXX50: '^STOXX50E',

  // Forex. Yahoo drops the USD prefix on USD-base pairs.
  USDJPY: 'JPY=X',
  USDINR: 'INR=X',
  USDCHF: 'CHF=X',
  USDCAD: 'CAD=X',
  USDCNY: 'CNY=X',
  DXY: 'DX-Y.NYB',

  // Commodity futures
  XAUUSD: 'GC=F',
  XAGUSD: 'SI=F',
  WTI: 'CL=F',
  BRENT: 'BZ=F',
  NATGAS: 'NG=F',
  COPPER: 'HG=F',
  PLATINUM: 'PL=F',
  ALUMINIUM: 'ALI=F',
  WHEAT: 'ZW=F',
  CORN: 'ZC=F',
  SOYBEAN: 'ZS=F',
  COFFEE: 'KC=F',

  // Treasury yield indices. Yahoo quotes these as the yield itself, which is
  // what the bond instruments in this universe display.
  US5Y: '^FVX',
  US10Y: '^TNX',
  US30Y: '^TYX',

  // Indian ETF
  NIFTYBEES: 'NIFTYBEES.NS',
};

/**
 * Sovereign yields with no dependable Yahoo instrument. Listing them keeps the
 * intent explicit rather than leaving a silent gap.
 */
const YAHOO_UNSUPPORTED = new Set(['US2Y', 'IN10Y', 'DE10Y', 'GB10Y', 'JP10Y']);

/** Yahoo ticker for a universe symbol, or null when there is no counterpart. */
export function toYahooSymbol(symbol: string): string | null {
  const upper = symbol.toUpperCase();
  if (YAHOO_UNSUPPORTED.has(upper)) return null;

  const override = YAHOO_OVERRIDES[upper];
  if (override) return override;

  const asset = getAsset(upper);
  if (!asset) return null;

  switch (asset.type) {
    case 'crypto':
      return `${upper}-USD`;
    case 'forex':
      // Remaining pairs are non-USD-base (EURUSD, GBPUSD, EURGBP …).
      return `${upper}=X`;
    case 'stock':
    case 'etf':
      // Indian listings need the NSE suffix; US listings are bare.
      return asset.country === 'IN' ? `${upper}.NS` : upper;
    default:
      return upper;
  }
}

/** Reverse lookup, so a batched response can be attributed back to the universe. */
export function fromYahooSymbol(yahooSymbol: string, candidates: string[]): string | null {
  return candidates.find((c) => toYahooSymbol(c) === yahooSymbol) ?? null;
}

/* -------------------------------------------------------------------------- */
/*                                  CoinGecko                                  */
/* -------------------------------------------------------------------------- */

/** Universe crypto symbol → CoinGecko coin id. */
export const COINGECKO_IDS: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  BNB: 'binancecoin',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  AVAX: 'avalanche-2',
  LINK: 'chainlink',
  DOT: 'polkadot',
  MATIC: 'matic-network',
  LTC: 'litecoin',
  UNI: 'uniswap',
  AAVE: 'aave',
  ATOM: 'cosmos',
  SHIB: 'shiba-inu',
};

export const COINGECKO_SYMBOL_BY_ID: Record<string, string> = Object.fromEntries(
  Object.entries(COINGECKO_IDS).map(([symbol, id]) => [id, symbol]),
);

/* -------------------------------------------------------------------------- */
/*                                 Frankfurter                                 */
/* -------------------------------------------------------------------------- */

/**
 * Forex pairs expressed as base/quote against the ECB reference set.
 * DXY is an index rather than a pair, so it is not resolvable here.
 */
export const FX_PAIRS: Record<string, { base: string; quote: string }> = {
  EURUSD: { base: 'EUR', quote: 'USD' },
  GBPUSD: { base: 'GBP', quote: 'USD' },
  USDJPY: { base: 'USD', quote: 'JPY' },
  USDINR: { base: 'USD', quote: 'INR' },
  USDCHF: { base: 'USD', quote: 'CHF' },
  AUDUSD: { base: 'AUD', quote: 'USD' },
  USDCAD: { base: 'USD', quote: 'CAD' },
  NZDUSD: { base: 'NZD', quote: 'USD' },
  EURGBP: { base: 'EUR', quote: 'GBP' },
  EURJPY: { base: 'EUR', quote: 'JPY' },
  USDCNY: { base: 'USD', quote: 'CNY' },
};

/* -------------------------------------------------------------------------- */
/*                                   Finnhub                                   */
/* -------------------------------------------------------------------------- */

/**
 * Finnhub's free tier covers US equities only. Anything else is left to the
 * other providers rather than burning quota on a request that cannot succeed.
 */
export function toFinnhubSymbol(symbol: string): string | null {
  const asset = getAsset(symbol.toUpperCase());
  if (!asset) return null;
  if (asset.type !== 'stock' && asset.type !== 'etf') return null;
  if (asset.country !== 'US') return null;
  return symbol.toUpperCase().replace('.', '-');
}
