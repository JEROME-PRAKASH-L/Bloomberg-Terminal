/**
 * Shared helpers for route handlers: consistent envelopes, cache headers and
 * error shapes so every endpoint behaves the same way.
 */

import { NextResponse } from 'next/server';

export type EnvelopeSource = 'simulated' | 'live' | 'mixed';

export interface ApiEnvelope<T> {
  data: T;
  meta: {
    generatedAt: string;
    source: EnvelopeSource;
    disclaimer: string;
    count?: number;
    /** How many rows carry provider data, when the response is mixed. */
    liveCount?: number;
  };
}

const DISCLAIMERS: Record<EnvelopeSource, string> = {
  simulated:
    'Simulated demo market data. Not for real trading, valuation or regulatory purposes.',
  live: 'Live data from third-party providers, delayed and provided without warranty. Not for real trading, valuation or regulatory purposes.',
  mixed:
    'Mixed live and simulated data — see each row’s source. Not for real trading, valuation or regulatory purposes.',
};

export function ok<T>(data: T, extra: Partial<ApiEnvelope<T>['meta']> = {}, maxAge = 15) {
  const source = extra.source ?? 'simulated';
  const body: ApiEnvelope<T> = {
    data,
    meta: {
      generatedAt: new Date().toISOString(),
      disclaimer: DISCLAIMERS[source],
      ...extra,
      source,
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
