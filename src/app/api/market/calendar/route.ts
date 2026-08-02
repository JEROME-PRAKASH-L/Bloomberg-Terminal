import type { NextRequest } from 'next/server';
import type { CountryCode, EconomicEventType, EventImportance } from '@/types/market';
import { groupEventsByDate, queryEvents, upcomingHighImpact } from '@/lib/market/calendar';
import { fail, ok, parseList, parseNumber } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/market/calendar
 *   ?view=high-impact&limit=8
 *   ?countries=US,IN&importance=high&types=Inflation&from=&to=&grouped=true
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  try {
    if (params.get('view') === 'high-impact') {
      const events = upcomingHighImpact(parseNumber(params.get('limit')) ?? 8);
      return ok(events, { count: events.length }, 120);
    }

    const events = queryEvents({
      countries: parseList(params.get('countries')) as CountryCode[],
      importance: parseList(params.get('importance')) as EventImportance[],
      types: parseList(params.get('types')) as EconomicEventType[],
      from: params.get('from') ?? undefined,
      to: params.get('to') ?? undefined,
      query: params.get('query') ?? undefined,
    });

    if (params.get('grouped') === 'true') {
      return ok(groupEventsByDate(events), { count: events.length }, 120);
    }
    return ok(events, { count: events.length }, 120);
  } catch (error) {
    return fail('Calendar query failed.', 500, error instanceof Error ? error.message : undefined);
  }
}
