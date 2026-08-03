/**
 * Shared helpers for route handlers: consistent envelopes, cache headers and
 * error shapes so every endpoint behaves the same way.
 */

import { NextResponse } from 'next/server';

export interface ApiEnvelope<T> {
  data: T;
  meta: {
    generatedAt: string;
    source: 'simulated';
    disclaimer: string;
    count?: number;
  };
}

const DISCLAIMER =
  'Simulated demo market data. Not for real trading, valuation or regulatory purposes.';

export function ok<T>(data: T, extra: Partial<ApiEnvelope<T>['meta']> = {}, maxAge = 15) {
  const body: ApiEnvelope<T> = {
    data,
    meta: {
      generatedAt: new Date().toISOString(),
      source: 'simulated',
      disclaimer: DISCLAIMER,
      ...extra,
    },
  };
  return NextResponse.json(body, {
    headers: {
      'Cache-Control': `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 4}`,
    },
  });
}

export function fail(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: { message, details } }, { status });
}

/** Parse a comma-separated query parameter into a trimmed list. */
export function parseList(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

export function parseNumber(value: string | null): number | undefined {
  if (value == null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}
