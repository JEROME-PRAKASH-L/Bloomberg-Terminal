import { ASSETS } from '@/lib/market/universe';
import { getNewsPool } from '@/lib/market/news';
import { getEconomicEvents } from '@/lib/market/calendar';
import { sessionDate } from '@/lib/market/series';
import { ok } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/** Liveness and capability probe — useful for deployment smoke tests. */
export async function GET() {
  return ok(
    {
      status: 'operational',
      version: '1.0.0',
      sessionDate: sessionDate(),
      engine: {
        seed: process.env.NEXT_PUBLIC_MARKET_SEED ?? 'finsphere-2026',
        instruments: ASSETS.length,
        assetClasses: Array.from(new Set(ASSETS.map((a) => a.type))),
        newsArticles: getNewsPool().length,
        calendarEvents: getEconomicEvents().length,
      },
      supabaseConfigured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      ),
    },
    {},
    5,
  );
}
