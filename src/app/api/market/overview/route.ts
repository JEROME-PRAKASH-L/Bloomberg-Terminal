import type { NextRequest } from 'next/server';
import type { CountryCode } from '@/types/market';
import { marketOverview } from '@/lib/market/quotes';
import { fail, ok } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/** GET /api/market/overview?country=US|IN — full cross-asset market snapshot. */
export async function GET(request: NextRequest) {
  const country = (request.nextUrl.searchParams.get('country') as CountryCode | null) ?? undefined;
  try {
    return ok(marketOverview(country));
  } catch (error) {
    return fail('Failed to build market overview.', 500, error instanceof Error ? error.message : undefined);
  }
}
