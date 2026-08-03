/**
 * Currency conversion.
 *
 * Cross rates are triangulated through the US dollar using the quoted pairs in
 * the universe. This matters wherever a single balance spans instruments quoted
 * in different currencies — the paper-trading account being the main case, since
 * a cash balance denominated in one currency cannot meaningfully be debited by a
 * notional expressed in another.
 */

import { getAsset } from './universe';
import { getQuote } from './quotes';

/** Pairs that resolve a currency against USD, and whether they need inverting. */
const USD_PAIRS: Record<string, { symbol: string; invert: boolean }> = {
  EUR: { symbol: 'EURUSD', invert: false },
  GBP: { symbol: 'GBPUSD', invert: false },
  AUD: { symbol: 'AUDUSD', invert: false },
  NZD: { symbol: 'NZDUSD', invert: false },
  JPY: { symbol: 'USDJPY', invert: true },
  INR: { symbol: 'USDINR', invert: true },
  CHF: { symbol: 'USDCHF', invert: true },
  CAD: { symbol: 'USDCAD', invert: true },
  CNY: { symbol: 'USDCNY', invert: true },
};

/** Value of one unit of `currency` expressed in USD. */
export function rateToUsd(currency: string): number {
  if (currency === 'USD') return 1;
  const entry = USD_PAIRS[currency];
  if (!entry) return 1;
  const price = getQuote(entry.symbol).price;
  if (!Number.isFinite(price) || price <= 0) return 1;
  return entry.invert ? 1 / price : price;
}

/** Convert an amount between any two supported currencies. */
export function convertCurrency(amount: number, from: string, to: string): number {
  if (from === to) return amount;
  return (amount * rateToUsd(from)) / rateToUsd(to);
}

/** Convert a price quoted in an instrument's own currency into `base`. */
export function priceInBase(symbol: string, price: number, base = 'USD'): number {
  const asset = getAsset(symbol);
  if (!asset) return price;
  return convertCurrency(price, asset.currency, base);
}

/** The currency an instrument is quoted in. */
export function quoteCurrency(symbol: string): string {
  return getAsset(symbol)?.currency ?? 'USD';
}

export const SUPPORTED_FX = ['USD', ...Object.keys(USD_PAIRS)];
