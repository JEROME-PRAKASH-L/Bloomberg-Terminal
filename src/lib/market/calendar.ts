/**
 * Economic calendar generation.
 *
 * Recurring macro releases are placed on a realistic cadence (monthly CPI,
 * eight-per-year policy meetings, quarterly GDP) across a ±45-day window, and
 * corporate earnings dates are pulled from the fundamentals engine so the
 * calendar agrees with each asset's earnings history.
 */

import type {
  CountryCode,
  EconomicEvent,
  EconomicEventType,
  EventImportance,
  Sentiment,
} from '@/types/market';
import { lastTradingDay } from './series';
import { rngFor, MARKET_SEED } from './random';
import { upcomingEarnings } from './fundamentals';
import { getAsset } from './universe';

const MS_DAY = 86_400_000;

interface EventSeed {
  name: string;
  country: CountryCode;
  type: EconomicEventType;
  importance: EventImportance;
  unit: string;
  base: number;
  spread: number;
  /** Release cadence in days. */
  cadence: number;
  /** Offset within the cadence cycle so releases do not all collide. */
  phase: number;
  time: string;
  description: string;
}

const SEEDS: EventSeed[] = [
  { name: 'Federal Funds Rate Decision', country: 'US', type: 'Interest Rate', importance: 'high', unit: '%', base: 5.0, spread: 0.25, cadence: 45, phase: 12, time: '18:00', description: 'The Federal Open Market Committee announces its target range for the federal funds rate, the primary instrument of US monetary policy.' },
  { name: 'CPI (YoY)', country: 'US', type: 'Inflation', importance: 'high', unit: '%', base: 2.9, spread: 0.3, cadence: 30, phase: 12, time: '12:30', description: 'Headline consumer price inflation, the most closely watched measure of US price pressures.' },
  { name: 'Core CPI (MoM)', country: 'US', type: 'Inflation', importance: 'high', unit: '%', base: 0.3, spread: 0.1, cadence: 30, phase: 12, time: '12:30', description: 'Consumer prices excluding food and energy, used to gauge the underlying inflation trend.' },
  { name: 'Non-Farm Payrolls', country: 'US', type: 'Employment', importance: 'high', unit: 'K', base: 175, spread: 65, cadence: 30, phase: 3, time: '12:30', description: 'Net change in paid US employees excluding farm workers — the single most market-moving labour indicator.' },
  { name: 'Unemployment Rate', country: 'US', type: 'Employment', importance: 'high', unit: '%', base: 4.2, spread: 0.2, cadence: 30, phase: 3, time: '12:30', description: 'Share of the US labour force that is unemployed and actively seeking work.' },
  { name: 'Initial Jobless Claims', country: 'US', type: 'Employment', importance: 'medium', unit: 'K', base: 224, spread: 18, cadence: 7, phase: 4, time: '12:30', description: 'Weekly count of new applications for unemployment insurance — a high-frequency read on labour demand.' },
  { name: 'GDP Growth Rate (QoQ, Annualised)', country: 'US', type: 'GDP', importance: 'high', unit: '%', base: 2.8, spread: 0.7, cadence: 90, phase: 25, time: '12:30', description: 'Annualised quarter-on-quarter change in US real gross domestic product.' },
  { name: 'ISM Manufacturing PMI', country: 'US', type: 'Manufacturing', importance: 'medium', unit: 'index', base: 47.8, spread: 1.8, cadence: 30, phase: 1, time: '14:00', description: 'Survey of manufacturing purchasing managers; readings above 50 indicate expansion.' },
  { name: 'ISM Services PMI', country: 'US', type: 'Manufacturing', importance: 'medium', unit: 'index', base: 52.4, spread: 1.6, cadence: 30, phase: 3, time: '14:00', description: 'Survey of non-manufacturing purchasing managers covering the dominant services economy.' },
  { name: 'Retail Sales (MoM)', country: 'US', type: 'Consumer', importance: 'medium', unit: '%', base: 0.4, spread: 0.5, cadence: 30, phase: 15, time: '12:30', description: 'Month-on-month change in receipts at US retail and food service establishments.' },
  { name: 'FOMC Chair Press Conference', country: 'US', type: 'Central Bank Speech', importance: 'high', unit: '', base: 0, spread: 0, cadence: 45, phase: 12, time: '18:30', description: 'Post-meeting press conference in which the Chair explains the policy decision and outlook.' },
  { name: 'Crude Oil Inventories', country: 'US', type: 'Trade', importance: 'low', unit: 'Mbbl', base: -1.2, spread: 3.4, cadence: 7, phase: 3, time: '14:30', description: 'Weekly change in US commercial crude oil stockpiles reported by the Energy Information Administration.' },
  { name: 'Building Permits', country: 'US', type: 'Housing', importance: 'low', unit: 'M', base: 1.42, spread: 0.06, cadence: 30, phase: 17, time: '12:30', description: 'Number of new privately-owned housing units authorised by building permits.' },

  { name: 'RBI Repo Rate Decision', country: 'IN', type: 'Interest Rate', importance: 'high', unit: '%', base: 6.5, spread: 0.25, cadence: 60, phase: 8, time: '04:30', description: 'The Reserve Bank of India Monetary Policy Committee announces the policy repo rate.' },
  { name: 'CPI Inflation (YoY)', country: 'IN', type: 'Inflation', importance: 'high', unit: '%', base: 4.8, spread: 0.4, cadence: 30, phase: 12, time: '12:00', description: 'Headline consumer price inflation for India, the RBI\'s primary policy target.' },
  { name: 'WPI Inflation (YoY)', country: 'IN', type: 'Inflation', importance: 'medium', unit: '%', base: 2.1, spread: 0.6, cadence: 30, phase: 14, time: '06:30', description: 'Wholesale price inflation, an early indicator of pipeline cost pressure in India.' },
  { name: 'GDP Growth Rate (YoY)', country: 'IN', type: 'GDP', importance: 'high', unit: '%', base: 7.2, spread: 0.6, cadence: 90, phase: 30, time: '12:00', description: 'Year-on-year change in India\'s real gross domestic product.' },
  { name: 'Manufacturing PMI', country: 'IN', type: 'Manufacturing', importance: 'medium', unit: 'index', base: 58.1, spread: 1.2, cadence: 30, phase: 1, time: '05:00', description: 'S&P Global India manufacturing purchasing managers index.' },
  { name: 'Trade Balance', country: 'IN', type: 'Trade', importance: 'medium', unit: 'B', base: -21.4, spread: 3.2, cadence: 30, phase: 15, time: '11:30', description: 'Difference between India\'s merchandise exports and imports.' },
  { name: 'Industrial Production (YoY)', country: 'IN', type: 'Manufacturing', importance: 'low', unit: '%', base: 4.9, spread: 1.4, cadence: 30, phase: 12, time: '12:00', description: 'Year-on-year growth in India\'s index of industrial production.' },

  { name: 'ECB Deposit Facility Rate', country: 'EU', type: 'Interest Rate', importance: 'high', unit: '%', base: 3.5, spread: 0.25, cadence: 42, phase: 20, time: '12:15', description: 'The European Central Bank\'s policy rate decision for the euro area.' },
  { name: 'HICP Flash Estimate (YoY)', country: 'EU', type: 'Inflation', importance: 'high', unit: '%', base: 2.4, spread: 0.3, cadence: 30, phase: 29, time: '09:00', description: 'Preliminary euro area harmonised consumer price inflation.' },
  { name: 'Eurozone GDP (QoQ)', country: 'EU', type: 'GDP', importance: 'medium', unit: '%', base: 0.3, spread: 0.2, cadence: 90, phase: 40, time: '09:00', description: 'Quarter-on-quarter change in euro area real gross domestic product.' },
  { name: 'German ZEW Sentiment', country: 'DE', type: 'Manufacturing', importance: 'low', unit: 'index', base: 19.2, spread: 6.5, cadence: 30, phase: 9, time: '09:00', description: 'Survey of institutional investor expectations for the German economy.' },

  { name: 'BoE Bank Rate Decision', country: 'GB', type: 'Interest Rate', importance: 'high', unit: '%', base: 5.0, spread: 0.25, cadence: 42, phase: 5, time: '11:00', description: 'The Bank of England Monetary Policy Committee announces the Bank Rate.' },
  { name: 'UK CPI (YoY)', country: 'GB', type: 'Inflation', importance: 'high', unit: '%', base: 2.2, spread: 0.3, cadence: 30, phase: 16, time: '06:00', description: 'United Kingdom headline consumer price inflation.' },
  { name: 'UK Unemployment Rate', country: 'GB', type: 'Employment', importance: 'medium', unit: '%', base: 4.4, spread: 0.2, cadence: 30, phase: 11, time: '06:00', description: 'ILO measure of UK unemployment as a share of the labour force.' },

  { name: 'BoJ Policy Rate Decision', country: 'JP', type: 'Interest Rate', importance: 'high', unit: '%', base: 0.25, spread: 0.1, cadence: 45, phase: 30, time: '03:00', description: 'The Bank of Japan announces its short-term policy interest rate.' },
  { name: 'Japan CPI (YoY)', country: 'JP', type: 'Inflation', importance: 'medium', unit: '%', base: 2.8, spread: 0.3, cadence: 30, phase: 18, time: '23:30', description: 'Japanese nationwide consumer price inflation.' },
  { name: 'Tankan Large Manufacturers Index', country: 'JP', type: 'Manufacturing', importance: 'low', unit: 'index', base: 13, spread: 3, cadence: 90, phase: 60, time: '23:50', description: 'Bank of Japan quarterly survey of business sentiment among large manufacturers.' },

  { name: 'China Manufacturing PMI', country: 'CN', type: 'Manufacturing', importance: 'medium', unit: 'index', base: 49.4, spread: 1.1, cadence: 30, phase: 30, time: '01:30', description: 'Official Chinese manufacturing purchasing managers index.' },
  { name: 'China GDP (YoY)', country: 'CN', type: 'GDP', importance: 'high', unit: '%', base: 4.8, spread: 0.4, cadence: 90, phase: 17, time: '02:00', description: 'Year-on-year growth in Chinese real gross domestic product.' },
];

/** Window of days around today for which the calendar is generated. */
const WINDOW_BEFORE = 45;
const WINDOW_AFTER = 45;

function formatValue(value: number, unit: string): string {
  if (unit === '') return '—';
  if (unit === '%') return `${value.toFixed(value < 1 && value > -1 ? 2 : 1)}%`;
  if (unit === 'K') return `${Math.round(value)}K`;
  if (unit === 'M') return `${value.toFixed(2)}M`;
  if (unit === 'B') return `$${value.toFixed(1)}B`;
  if (unit === 'Mbbl') return `${value.toFixed(1)}M`;
  return value.toFixed(1);
}

/** Whether a beat/miss is good or bad depends on the series. */
function impactOf(seed: EventSeed, actual: number, forecast: number): Sentiment {
  const delta = actual - forecast;
  if (Math.abs(delta) < seed.spread * 0.12) return 'neutral';
  const inverted =
    seed.type === 'Inflation' ||
    seed.name.includes('Unemployment') ||
    seed.name.includes('Jobless');
  const good = inverted ? delta < 0 : delta > 0;
  return good ? 'positive' : 'negative';
}

let cache: { day: number; events: EconomicEvent[] } | null = null;

/** All calendar events across the generation window, sorted chronologically. */
export function getEconomicEvents(): EconomicEvent[] {
  const today = lastTradingDay();
  if (cache && cache.day === today) return cache.events;

  const events: EconomicEvent[] = [];

  for (const seed of SEEDS) {
    for (let offset = -WINDOW_BEFORE; offset <= WINDOW_AFTER; offset++) {
      const day = today + offset;
      if ((((day - seed.phase) % seed.cadence) + seed.cadence) % seed.cadence !== 0) continue;

      const dow = ((day % 7) + 7) % 7; // 0=Thu
      if (dow === 2 || dow === 3) continue; // skip weekends

      const rng = rngFor(MARKET_SEED, 'event', seed.name, seed.country, day);
      const previous = seed.base + rng.normal(0, seed.spread * 0.6);
      const forecast = previous + rng.normal(0, seed.spread * 0.35);
      const actualNum = forecast + rng.normal(0, seed.spread * 0.55);
      const isPast = day < today || (day === today && rng.chance(0.5));
      const hasValues = seed.unit !== '';

      const iso = new Date(day * MS_DAY).toISOString().slice(0, 10);
      const [hh, mm] = seed.time.split(':').map(Number);

      events.push({
        id: `ev-${seed.country}-${seed.name.replace(/[^a-z0-9]/gi, '')}-${day}`,
        name: seed.name,
        country: seed.country,
        type: seed.type,
        date: iso,
        time: seed.time,
        timestamp: day * MS_DAY + hh * 3_600_000 + mm * 60_000,
        importance: seed.importance,
        previous: hasValues ? formatValue(previous, seed.unit) : null,
        forecast: hasValues ? formatValue(forecast, seed.unit) : null,
        actual: isPast && hasValues ? formatValue(actualNum, seed.unit) : null,
        unit: seed.unit,
        impact: isPast && hasValues ? impactOf(seed, actualNum, forecast) : null,
        description: seed.description,
      });
    }
  }

  // Corporate earnings sourced from the fundamentals engine.
  for (const e of upcomingEarnings(40)) {
    const asset = getAsset(e.symbol);
    if (!asset) continue;
    const day = Math.floor(new Date(e.reportDate).getTime() / MS_DAY);
    if (day < today - WINDOW_BEFORE || day > today + WINDOW_AFTER) continue;
    const rng = rngFor(MARKET_SEED, 'earn-event', e.symbol, day);
    const time = asset.country === 'IN' ? '11:30' : '21:00';
    const [hh, mm] = time.split(':').map(Number);

    events.push({
      id: `ev-earn-${e.symbol}-${day}`,
      name: `${asset.name} — ${e.period} Results`,
      country: asset.country,
      type: 'Earnings',
      date: e.reportDate,
      time,
      timestamp: day * MS_DAY + hh * 3_600_000 + mm * 60_000,
      importance: asset.marketCap > 3e11 || asset.marketCap > 5e12 ? 'high' : rng.chance(0.5) ? 'medium' : 'low',
      previous: `EPS ${e.epsEstimate.toFixed(2)}`,
      forecast: `EPS ${e.epsEstimate.toFixed(2)}`,
      actual: e.epsActual != null ? `EPS ${e.epsActual.toFixed(2)}` : null,
      unit: '',
      impact: e.surprisePercent == null ? null : e.surprisePercent > 0 ? 'positive' : 'negative',
      description: `${asset.name} reports ${e.period} results. Consensus expects earnings per share of ${e.epsEstimate.toFixed(2)} on revenue of approximately ${(e.revenueEstimate / 1e9).toFixed(2)} billion.`,
    });
  }

  events.sort((a, b) => a.timestamp - b.timestamp);
  cache = { day: today, events };
  return events;
}

export interface CalendarFilters {
  countries?: CountryCode[];
  importance?: EventImportance[];
  types?: EconomicEventType[];
  from?: string;
  to?: string;
  query?: string;
}

export function queryEvents(filters: CalendarFilters = {}): EconomicEvent[] {
  let events = getEconomicEvents();

  if (filters.countries?.length) events = events.filter((e) => filters.countries!.includes(e.country));
  if (filters.importance?.length) events = events.filter((e) => filters.importance!.includes(e.importance));
  if (filters.types?.length) events = events.filter((e) => filters.types!.includes(e.type));
  if (filters.from) events = events.filter((e) => e.date >= filters.from!);
  if (filters.to) events = events.filter((e) => e.date <= filters.to!);
  if (filters.query) {
    const q = filters.query.toLowerCase();
    events = events.filter((e) => e.name.toLowerCase().includes(q) || e.type.toLowerCase().includes(q));
  }
  return events;
}

/** Group events by ISO date, ready for calendar rendering. */
export function groupEventsByDate(events: EconomicEvent[]): { date: string; events: EconomicEvent[] }[] {
  const map = new Map<string, EconomicEvent[]>();
  for (const e of events) {
    const list = map.get(e.date) ?? [];
    list.push(e);
    map.set(e.date, list);
  }
  return [...map.entries()]
    .map(([date, list]) => ({ date, events: list.sort((a, b) => a.timestamp - b.timestamp) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Next `limit` high-impact events from today forward. */
export function upcomingHighImpact(limit = 6): EconomicEvent[] {
  const today = new Date(lastTradingDay() * MS_DAY).toISOString().slice(0, 10);
  return getEconomicEvents()
    .filter((e) => e.date >= today && e.importance === 'high')
    .slice(0, limit);
}

export const EVENT_TYPES: EconomicEventType[] = [
  'Interest Rate',
  'Inflation',
  'GDP',
  'Employment',
  'Manufacturing',
  'Central Bank Speech',
  'Earnings',
  'Trade',
  'Housing',
  'Consumer',
];

export const IMPORTANCE_LEVELS: EventImportance[] = ['low', 'medium', 'high'];
