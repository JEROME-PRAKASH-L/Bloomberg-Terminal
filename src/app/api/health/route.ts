import { ASSETS } from '@/lib/market/universe';
import { getNewsPool } from '@/lib/market/news';
import { getEconomicEvents } from '@/lib/market/calendar';
import { sessionDate } from '@/lib/market/series';
import { fetchLiveQuotes, LIVE_ENABLED } from '@/lib/market/live';
import { ok } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/** One symbol per keyless provider, so the probe reports real reachability. */
const PROBE_SYMBOLS = ['AAPL', 'BTC', 'EURUSD'];

/** Liveness and capability probe — useful for deployment smoke tests. */
export async function GET() {
  let liveProviders: string[] = [];
  let liveReachable = 0;
  if (LIVE_ENABLED) {
    try {
      const probe = await fetchLiveQuotes(PROBE_SYMBOLS);
      liveReachable = probe.size;
      liveProviders = Array.from(new Set([...probe.values()].map((q) => q.provider)));
    } catch {
      // A failing probe is itself the answer; leave the counters at zero.
    }
  }

  return ok(
    {
      status: 'operational',
      version: '1.0.0',
      sessionDate: sessionDate(),
      liveData: {
        enabled: LIVE_ENABLED,
        providersResponding: liveProviders,
        probe: `${liveReachable}/${PROBE_SYMBOLS.length}`,
        finnhubKeyConfigured: Boolean(process.env.FINNHUB_API_KEY),
      },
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
