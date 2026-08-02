import type { Metadata } from 'next';
import Link from 'next/link';
import { ASSETS } from '@/lib/market/universe';
import { Panel } from '@/components/ui/Panel';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { DISCLAIMER_TEXT } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'About',
  description: 'How FinSphere Pro is built: the deterministic market engine, the architecture, and what is real versus simulated.',
};

const ARCHITECTURE = [
  {
    layer: 'Market engine',
    detail:
      'A deterministic simulator seeded from a single master value. Prices follow geometric Brownian motion with a regime-switching volatility overlay, then are affinely rescaled so each series terminates exactly on its anchor price. Because everything derives from the seed, server and client renders agree byte for byte — no hydration mismatch, no flickering numbers on first paint.',
  },
  {
    layer: 'Fundamentals',
    detail:
      'Statements are generated from a symbol-seeded growth model and then made internally consistent: the balance sheet balances, free cash flow reconciles to operating cash flow less capital expenditure, earnings per share ties to net income over share count, and the trailing multiple derived from the statements matches the quote.',
  },
  {
    layer: 'Indicators',
    detail:
      'A pure-function library covering SMA, EMA, WMA, RSI, MACD, Bollinger Bands, ATR, VWAP, stochastics, on-balance volume and fractal pivot detection for support and resistance. Every series returns the same length as its input with nulls in the warm-up region, so charts align without index arithmetic.',
  },
  {
    layer: 'Portfolio analytics',
    detail:
      'Positions are derived by replaying the transaction ledger with average-cost basis. Portfolio volatility uses the weighted covariance of constituent return series rather than a naive weighted average, so genuine diversification actually reduces the number.',
  },
  {
    layer: 'AI assistant',
    detail:
      'An intent classifier over a set of analysis handlers. It is not a language model: each handler reads live terminal state and composes an answer from computed values, which is why the figures always reconcile with the rest of the platform.',
  },
  {
    layer: 'Persistence',
    detail:
      'Two interchangeable backends behind one interface. With Supabase credentials configured, data lives in Postgres with row-level security. Without them, the application runs in Demo Mode against a localStorage adapter — fully functional, nothing leaving the device.',
  },
];

export default function AboutPage() {
  const types = Array.from(new Set(ASSETS.map((a) => a.type)));

  return (
    <>
      <div className="mb-8 max-w-3xl">
        <Badge tone="accent" className="mb-3">About the platform</Badge>
        <h1 className="text-[32px] font-bold leading-tight tracking-tight text-[var(--text-primary)]">
          A financial terminal built to be understood
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          FinSphere Pro is a demonstration and educational market intelligence platform. It reproduces the
          workflow of an institutional terminal — information density, keyboard-first navigation, cross-linked
          research — on a synthetic market that anyone can explore without a data licence.
        </p>
      </div>

      <div className="mb-8 grid gap-3 sm:grid-cols-4">
        {[
          [String(ASSETS.length), 'Instruments'],
          [String(types.length), 'Asset classes'],
          ['1,300', 'Sessions of history'],
          ['27', 'Application pages'],
        ].map(([value, label]) => (
          <div key={label} className="panel px-4 py-3">
            <p className="num text-[24px] font-bold text-[var(--accent)]">{value}</p>
            <p className="text-[11px] uppercase tracking-wide text-[var(--text-tertiary)]">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <section>
            <h2 className="mb-3 text-[18px] font-bold text-[var(--text-primary)]">How it is built</h2>
            <div className="space-y-2.5">
              {ARCHITECTURE.map((a) => (
                <div key={a.layer} className="panel p-4">
                  <h3 className="text-[13.5px] font-semibold text-[var(--accent)]">{a.layer}</h3>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">{a.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[18px] font-bold text-[var(--text-primary)]">What is real and what is not</h2>
            <div className="panel p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="label-xs mb-2 text-[var(--up)]">Genuinely functional</p>
                  <ul className="space-y-1.5 text-[12px] text-[var(--text-secondary)]">
                    {[
                      'Every calculation — indicators, statements, portfolio maths, risk metrics',
                      'Search, screening, filtering, sorting and CSV export',
                      'Portfolio ledger with realised and unrealised profit and loss',
                      'PDF report generation with vector charts',
                      'Paper trading with buying-power and position accounting',
                      'Alerts evaluated on every price tick',
                      'Authentication, roles and permission enforcement',
                    ].map((x) => (
                      <li key={x} className="flex gap-1.5">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--up)]" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="label-xs mb-2 text-[var(--accent)]">Simulated</p>
                  <ul className="space-y-1.5 text-[12px] text-[var(--text-secondary)]">
                    {[
                      'All prices, volumes and historical series',
                      'Financial statements and analyst coverage',
                      'News headlines, bodies and sentiment scores',
                      'Economic calendar values and macro indicators',
                      'Institutional ownership and insider transactions',
                      'The administrator console user directory',
                    ].map((x) => (
                      <li key={x} className="flex gap-1.5">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
                The data layer is provider-agnostic. API routes return the same shapes a live feed would, so
                connecting a real provider is a single-module change rather than a rewrite.
              </p>
            </div>
          </section>
        </div>

        <aside className="space-y-3">
          <Panel title="Technology">
            <ul className="space-y-1.5 text-[12px]">
              {[
                ['Next.js 15', 'App Router, server components'],
                ['React 19', 'Concurrent rendering'],
                ['TypeScript', 'Strict mode, zero any'],
                ['Tailwind CSS 4', 'Token-driven design system'],
                ['Zustand', 'Domain-scoped stores'],
                ['Recharts + custom SVG', 'Charting'],
                ['Framer Motion', 'Transitions'],
                ['jsPDF', 'Vector report generation'],
                ['Supabase', 'Auth and Postgres with RLS'],
              ].map(([name, detail]) => (
                <li key={name} className="flex items-start justify-between gap-3">
                  <span className="font-medium text-[var(--text-primary)]">{name}</span>
                  <span className="text-right text-[10.5px] text-[var(--text-tertiary)]">{detail}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Coverage">
            <ul className="space-y-1.5 text-[12px]">
              {[
                ['US equities', '36 names'],
                ['Indian equities', '30 names'],
                ['Global indices', '14 benchmarks'],
                ['ETFs', '8 funds'],
                ['Cryptocurrencies', '16 assets'],
                ['Forex pairs', '12 pairs'],
                ['Commodities', '12 contracts'],
                ['Sovereign bonds', '8 curves'],
              ].map(([name, count]) => (
                <li key={name} className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">{name}</span>
                  <span className="num text-[var(--text-tertiary)]">{count}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Get started">
            <p className="mb-3 text-[12px] leading-relaxed text-[var(--text-tertiary)]">
              The demo terminal opens with a funded portfolio, three watchlists, live alerts and a paper-trading
              account. No registration required.
            </p>
            <LinkButton href="/dashboard" variant="primary" size="md" fullWidth>
              Launch the terminal
            </LinkButton>
          </Panel>
        </aside>
      </div>

      <p className="mt-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-4 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
        {DISCLAIMER_TEXT}
      </p>
    </>
  );
}
