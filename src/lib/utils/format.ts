/**
 * Number, currency and date formatting used across every surface.
 *
 * Formatting is centralised so a table cell, a chart tooltip, a PDF report and
 * a CSV export always render the same value identically.
 */

import { CURRENCY_SYMBOLS } from '@/lib/market/universe';

export type NumberFormat = 'international' | 'indian';

/* -------------------------------------------------------------------------- */
/*                                  Currency                                   */
/* -------------------------------------------------------------------------- */

export function currencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] ?? `${currency} `;
}

/** Decimal places appropriate to a price level. */
export function priceDecimals(value: number): number {
  const abs = Math.abs(value);
  if (abs >= 1000) return 2;
  if (abs >= 1) return 2;
  if (abs >= 0.01) return 4;
  if (abs === 0) return 2;
  return 8;
}

export function formatPrice(value: number | null | undefined, currency = 'USD'): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const d = priceDecimals(value);
  return `${currencySymbol(currency)}${value.toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })}`;
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatInteger(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString('en-US');
}

/* -------------------------------------------------------------------------- */
/*                              Compact notation                               */
/* -------------------------------------------------------------------------- */

const INTL_UNITS: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
];

const INDIAN_UNITS: [number, string][] = [
  [1e7, 'Cr'],
  [1e5, 'L'],
  [1e3, 'K'],
];

/**
 * Compact number rendering. Indian mode uses crore/lakh, which is what analysts
 * covering NSE/BSE names actually expect to see.
 */
export function formatCompact(
  value: number | null | undefined,
  currency?: string,
  mode: NumberFormat = 'international',
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const prefix = currency ? currencySymbol(currency) : '';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs === 0) return `${prefix}0`;

  const units = mode === 'indian' ? INDIAN_UNITS : INTL_UNITS;
  for (const [threshold, suffix] of units) {
    if (abs >= threshold) {
      const scaled = abs / threshold;
      const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      return `${sign}${prefix}${scaled.toFixed(decimals)}${suffix}`;
    }
  }
  return `${sign}${prefix}${abs.toFixed(abs < 1 ? 4 : 2)}`;
}

/** Volume rendering — always compact, never currency-prefixed. */
export function formatVolume(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return formatCompact(value);
}

/* -------------------------------------------------------------------------- */
/*                                 Percentages                                 */
/* -------------------------------------------------------------------------- */

export function formatPercent(
  value: number | null | undefined,
  decimals = 2,
  withSign = true,
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const sign = withSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatChange(
  value: number | null | undefined,
  currency?: string,
  decimals?: number,
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const d = decimals ?? priceDecimals(value);
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  const prefix = currency ? currencySymbol(currency) : '';
  return `${sign}${prefix}${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })}`;
}

/** Semantic direction used to pick colour tokens. */
export function trendOf(value: number | null | undefined): 'up' | 'down' | 'flat' {
  if (value == null || !Number.isFinite(value) || Math.abs(value) < 1e-9) return 'flat';
  return value > 0 ? 'up' : 'down';
}

/* -------------------------------------------------------------------------- */
/*                                    Dates                                    */
/* -------------------------------------------------------------------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(input: string | number | Date): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatDateShort(input: string | number | Date): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]}`;
}

export function formatTime(input: string | number | Date): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

export function formatDateTime(input: string | number | Date): string {
  return `${formatDate(input)} · ${formatTime(input)} UTC`;
}

/**
 * "3h ago" style relative time.
 *
 * NOTE: call this from client components only (or inside `useEffect`), since it
 * reads the wall clock and would otherwise cause hydration mismatches.
 */
export function formatRelativeTime(input: string | number | Date, now: number = Date.now()): string {
  const t = new Date(input).getTime();
  if (Number.isNaN(t)) return '—';
  const diff = Math.max(0, now - t);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return formatDateShort(t);
}

/* -------------------------------------------------------------------------- */
/*                                Miscellaneous                                */
/* -------------------------------------------------------------------------- */

export function formatMultiple(value: number | null | undefined, decimals = 2): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(decimals)}×`;
}

export function formatBps(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)} bps`;
}

export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/** Deterministic hue from a string — used for avatars and watchlist colours. */
export function hueFromString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) % 360;
  return h;
}

export function pluralise(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : plural ?? `${singular}s`;
}
