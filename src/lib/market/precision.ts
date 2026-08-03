/**
 * Display precision by instrument class.
 *
 * A single magnitude-based rule is wrong for foreign exchange: EUR/USD trades
 * around 1.15 and moves in the fourth decimal, so rounding it to two decimals
 * rounds away the entire day's move and reports a real change as 0.00%. Pairs
 * therefore get pip-level precision, while equities keep the conventional two.
 */

import { getAsset } from './universe';

export function priceDecimals(symbol: string, reference: number): number {
  const abs = Math.abs(reference);
  const type = getAsset(symbol)?.type;

  if (type === 'forex') {
    // JPY-style and other large-quote pairs conventionally show three decimals;
    // everything else gets the fractional pip.
    return abs >= 20 ? 3 : 5;
  }

  if (type === 'crypto') {
    // Spans nine orders of magnitude, from BTC to SHIB.
    if (abs >= 1000) return 2;
    if (abs >= 1) return 4;
    return 8;
  }

  if (abs >= 1000) return 2;
  if (abs >= 1) return 2;
  if (abs >= 0.01) return 4;
  return 8;
}

/** Round a price the way its instrument class warrants. */
export function roundPrice(symbol: string, value: number, reference = value): number {
  return Number(value.toFixed(priceDecimals(symbol, reference)));
}
