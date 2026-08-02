'use client';

/**
 * Landing page.
 *
 * The hero preview is the real terminal running on live simulated data, not a
 * screenshot — which is the most convincing possible demonstration of what the
 * product does.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import * as Icons from 'lucide-react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Database,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ASSETS, TICKER_SYMBOLS } from '@/lib/market/universe';
import { marketBreadth, sentimentGauge, topGainers, topLosers } from '@/lib/market/quotes';
import { getSeries } from '@/lib/market/series';
import { getNewsPool } from '@/lib/market/news';
import { useAuthStore } from '@/lib/store/auth';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { BrandMark } from '@/components/layout/Sidebar';
import { PriceChart } from '@/components/charts/PriceChart';
import { Sparkline, GaugeArc, RatioBar } from '@/components/charts/Sparkline';
import { ChangePill } from '@/components/market/PriceChange';
import { AnimatedPrice } from '@/components/market/AnimatedNumber';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { cn } from '@/lib/utils/cn';
import {
  APP_HERO_HEADING,
  APP_HERO_SUBHEADING,
  DISCLAIMER_TEXT,
  FAQ_ITEMS,
  FEATURE_HIGHLIGHTS,
  PRICING_TIERS,
  TESTIMONIALS,
} from '@/lib/constants';
import { formatCompact, formatPercent, formatPrice, initials, truncate } from '@/lib/utils/format';

type IconName = keyof typeof Icons;

function FeatureIcon({ name, className }: { name: string; className?: string }) {
  const Icon = (Icons[name as IconName] ?? Icons.Circle) as React.ComponentType<{ className?: string }>;
  return <Icon className={className} aria-hidden />;
}

export default function LandingPage() {
  const router = useRouter();
  const signInWithDemo = useAuthStore((s) => s.signInWithDemo);
  const user = useAuthStore((s) => s.user);

  async function launchDemo() {
    if (!user) await signInWithDemo();
    router.push('/dashboard');
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-base)]">
      <LandingNav onLaunch={launchDemo} signedIn={Boolean(user)} />
      <TickerStrip />

      <main id="main-content">
        <Hero onLaunch={launchDemo} />
        <TerminalPreview />
        <Features />
        <AiSection />
        <PortfolioSection />
        <ReportSection />
        <SecuritySection />
        <Testimonials />
        <Pricing />
        <Faq />
        <FinalCta onLaunch={launchDemo} />
      </main>

      <SiteFooter />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Navigation                                  */
/* -------------------------------------------------------------------------- */

function LandingNav({ onLaunch, signedIn }: { onLaunch: () => void; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const links = [
    { label: 'Features', href: '#features' },
    { label: 'AI Assistant', href: '#ai' },
    { label: 'Reports', href: '#reports' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'FAQ', href: '#faq' },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4">
        <Link href="/" aria-label="FinSphere Pro">
          <BrandMark />
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Landing navigation">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-[12.5px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]">
              {l.label}
            </a>
          ))}
          <Link href="/about" className="text-[12.5px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]">
            About
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {signedIn ? (
            <LinkButton href="/dashboard" variant="primary" size="md" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Open terminal
            </LinkButton>
          ) : (
            <>
              <LinkButton href="/login" variant="ghost" size="md" className="hidden sm:inline-flex">
                Sign in
              </LinkButton>
              <Button variant="primary" size="md" onClick={onLaunch} leftIcon={<Zap className="h-3.5 w-3.5" />}>
                Launch Demo
              </Button>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation"
            aria-expanded={open}
            className="rounded p-1.5 text-[var(--text-secondary)] md:hidden"
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2 md:hidden" aria-label="Mobile navigation">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-2 text-[13px] text-[var(--text-secondary)]">
              {l.label}
            </a>
          ))}
          <Link href="/login" className="block py-2 text-[13px] font-semibold text-[var(--accent)]">
            Sign in
          </Link>
        </nav>
      )}
    </header>
  );
}

function TickerStrip() {
  const quotes = useLiveQuotes(TICKER_SYMBOLS.slice(0, 18));
  const track = useMemo(() => [...quotes, ...quotes], [quotes]);

  return (
    <div className="relative flex h-8 items-center overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <div className="ticker-track flex w-max items-center">
        {track.map((q, i) => (
          <Link
            key={`${q.symbol}-${i}`}
            href="/login"
            className="flex shrink-0 items-center gap-1.5 border-r border-[var(--border-subtle)] px-3.5 transition-colors hover:bg-[var(--bg-hover)]"
          >
            <span className="text-[11px] font-bold text-[var(--text-primary)]">{q.symbol}</span>
            <span className="num text-[11px] text-[var(--text-secondary)]">{formatPrice(q.price, q.currency)}</span>
            <span className={cn('num text-[11px] font-semibold', q.changePercent >= 0 ? 'text-up' : 'text-down')}>
              {formatPercent(q.changePercent)}
            </span>
          </Link>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[var(--bg-panel)] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--bg-panel)] to-transparent" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    Hero                                     */
/* -------------------------------------------------------------------------- */

function Hero({ onLaunch }: { onLaunch: () => void }) {
  const stats = useMemo(() => {
    const types = new Set(ASSETS.map((a) => a.type));
    return [
      { value: `${ASSETS.length}+`, label: 'Instruments' },
      { value: String(types.size), label: 'Asset classes' },
      { value: '20', label: 'Dashboard widgets' },
      { value: '18', label: 'Screener criteria' },
    ];
  }, []);

  return (
    <section className="relative overflow-hidden px-4 pb-12 pt-14 sm:pt-20">
      <div className="absolute inset-0 grid-bg opacity-40" aria-hidden />
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full opacity-[0.13] blur-[120px]"
        style={{ background: 'radial-gradient(circle, #f5a623 0%, transparent 70%)' }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-[1240px]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto max-w-3xl text-center"
        >
          <Badge tone="accent" className="mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-current pulse-dot" />
            Live simulated markets · No account required
          </Badge>

          <h1 className="text-balance text-[34px] font-bold leading-[1.08] tracking-tight text-[var(--text-primary)] sm:text-[46px] lg:text-[56px]">
            {APP_HERO_HEADING.split('. ').map((part, i, arr) => (
              <span key={i}>
                <span className={i === 1 ? 'text-gradient-brand' : undefined}>
                  {part}
                  {i < arr.length - 1 ? '.' : ''}
                </span>{' '}
              </span>
            ))}
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-balance text-[14px] leading-relaxed text-[var(--text-secondary)] sm:text-[15.5px]">
            {APP_HERO_SUBHEADING}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <Button variant="primary" size="lg" onClick={onLaunch} leftIcon={<Play className="h-3.5 w-3.5" />} className="px-6">
              Launch Demo Terminal
            </Button>
            <LinkButton href="/register" variant="secondary" size="lg" className="px-6">
              Create Free Account
            </LinkButton>
            <a href="#features">
              <Button variant="ghost" size="lg" rightIcon={<ChevronDown className="h-3.5 w-3.5" />}>
                View Platform Features
              </Button>
            </a>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label}>
                <p className="num text-[24px] font-bold text-[var(--accent)]">{s.value}</p>
                <p className="text-[11px] uppercase tracking-wide text-[var(--text-tertiary)]">{s.label}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Terminal preview                                */
/* -------------------------------------------------------------------------- */

function TerminalPreview() {
  const indices = useLiveQuotes(['SPX', 'NDX', 'NIFTY', 'BTC', 'XAUUSD', 'US10Y']);
  const spx = useLiveQuotes(['SPX'])[0];
  const candles = useMemo(() => getSeries('SPX', '6M'), []);
  const gainers = useMemo(() => topGainers({ limit: 5 }).map((q) => q.symbol), []);
  const losers = useMemo(() => topLosers({ limit: 5 }).map((q) => q.symbol), []);
  const gainerQuotes = useLiveQuotes(gainers);
  const loserQuotes = useLiveQuotes(losers);
  const breadth = useMemo(() => marketBreadth(), []);
  const gauge = useMemo(() => sentimentGauge(), []);
  const news = useMemo(() => getNewsPool().slice(0, 4), []);

  return (
    <section className="px-4 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-[1240px]"
      >
        <div className="overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-[var(--shadow-modal)]">
          {/* Chrome */}
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-3 py-2">
            <span className="flex gap-1.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            </span>
            <span className="ml-2 text-[11px] text-[var(--text-tertiary)]">
              finspherepro.io / dashboard
            </span>
            <Badge tone="up" className="ml-auto" dot>Live</Badge>
          </div>

          <div className="grid gap-2 p-2 lg:grid-cols-12">
            {/* Summary strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:col-span-12 lg:grid-cols-6">
              {indices.map((q) => (
                <div key={q.symbol} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2">
                  <p className="label-xs truncate">{q.symbol}</p>
                  <AnimatedPrice value={q.price} currency={q.currency} className="mt-0.5 block text-[14px] font-bold" />
                  <div className="mt-0.5">
                    <ChangePill value={q.changePercent} size="xs" />
                  </div>
                </div>
              ))}
            </div>

            {/* Chart */}
            <div className="rounded border border-[var(--border-subtle)] lg:col-span-8">
              <div className="flex items-baseline gap-2 border-b border-[var(--border-subtle)] px-3 py-2">
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">S&amp;P 500</span>
                {spx && (
                  <>
                    <AnimatedPrice value={spx.price} currency="USD" className="text-[13px]" />
                    <ChangePill value={spx.changePercent} size="xs" />
                  </>
                )}
                <span className="ml-auto flex gap-1">
                  {['1D', '1M', '6M', '1Y'].map((t) => (
                    <span
                      key={t}
                      className={cn(
                        'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                        t === '6M' ? 'bg-[var(--accent)] text-[#12141a]' : 'text-[var(--text-tertiary)]',
                      )}
                    >
                      {t}
                    </span>
                  ))}
                </span>
              </div>
              <PriceChart
                candles={candles}
                type="area"
                symbol="SPX"
                height={262}
                indicators={{ volume: true, sma50: true, sma200: false }}
                showToolbar={false}
              />
            </div>

            {/* Sentiment */}
            <div className="rounded border border-[var(--border-subtle)] p-3 lg:col-span-4">
              <p className="label-xs mb-2">Market Sentiment</p>
              <div className="flex justify-center">
                <GaugeArc value={gauge.score} label={gauge.label} size={116} strokeWidth={9} />
              </div>
              <div className="mt-2">
                <div className="mb-1 flex justify-between text-[10.5px]">
                  <span className="text-up">{breadth.advancers} advancing</span>
                  <span className="text-down">{breadth.decliners} declining</span>
                </div>
                <RatioBar
                  segments={[
                    { value: breadth.advancers, color: 'var(--up)' },
                    { value: breadth.unchanged, color: 'var(--flat)' },
                    { value: breadth.decliners, color: 'var(--down)' },
                  ]}
                />
              </div>
            </div>

            {/* Movers */}
            <div className="rounded border border-[var(--border-subtle)] p-2.5 lg:col-span-3">
              <p className="label-xs mb-1.5">Top Gainers</p>
              {gainerQuotes.map((q) => (
                <div key={q.symbol} className="flex items-center justify-between py-0.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">{q.symbol}</span>
                  <span className="num text-[11px] font-semibold text-up">{formatPercent(q.changePercent)}</span>
                </div>
              ))}
            </div>

            <div className="rounded border border-[var(--border-subtle)] p-2.5 lg:col-span-3">
              <p className="label-xs mb-1.5">Top Losers</p>
              {loserQuotes.map((q) => (
                <div key={q.symbol} className="flex items-center justify-between py-0.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">{q.symbol}</span>
                  <span className="num text-[11px] font-semibold text-down">{formatPercent(q.changePercent)}</span>
                </div>
              ))}
            </div>

            {/* News */}
            <div className="rounded border border-[var(--border-subtle)] p-2.5 lg:col-span-6">
              <p className="label-xs mb-1.5">Latest Headlines</p>
              {news.map((a) => (
                <div key={a.id} className="flex items-start gap-2 py-1">
                  <span
                    className={cn(
                      'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                      a.sentiment === 'positive' ? 'bg-[var(--up)]' : a.sentiment === 'negative' ? 'bg-[var(--down)]' : 'bg-[var(--flat)]',
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block text-[11px] font-medium leading-snug text-[var(--text-primary)]">
                      {truncate(a.headline, 74)}
                    </span>
                    <span className="block text-[9.5px] text-[var(--text-tertiary)]">{a.source} · {a.category}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-3 text-center text-[11px] text-[var(--text-tertiary)]">
          This is the live product, not a screenshot — prices update as you read.
        </p>
      </motion.div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Sections                                   */
/* -------------------------------------------------------------------------- */

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="label-xs mb-2 text-[var(--accent)]">{eyebrow}</p>
      <h2 className="text-balance text-[26px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
        {title}
      </h2>
      <p className="mt-3 text-balance text-[13.5px] leading-relaxed text-[var(--text-secondary)]">{description}</p>
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-[1240px]">
        <SectionHeading
          eyebrow="Platform"
          title="Everything a research desk actually needs"
          description="Nine capability areas built to the depth professionals expect — not a dashboard with placeholder tiles."
        />

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_HIGHLIGHTS.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.4, delay: (i % 3) * 0.06 }}
              className="panel group p-4 transition-colors hover:border-[var(--accent-border)]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-panel-2)] text-[var(--accent)] transition-colors group-hover:border-[var(--accent-border)] group-hover:bg-[var(--accent-soft)]">
                <FeatureIcon name={f.icon} className="h-4 w-4" />
              </span>
              <h3 className="mt-3 text-[14px] font-semibold text-[var(--text-primary)]">{f.title}</h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-tertiary)]">{f.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function AiSection() {
  const examples = [
    { q: 'What are the major risks in my portfolio?', a: 'Decomposes concentration, sector exposure, beta, volatility and drawdown, then runs linear stress scenarios against your actual holdings.' },
    { q: 'Compare AAPL and MSFT', a: 'Side-by-side valuation, growth, profitability, technicals and analyst consensus — with a read-through explaining what the differences mean.' },
    { q: 'Explain RSI and MACD', a: 'Plain-language explainers covering calculation, conventional reading, practical use and the common misinterpretations.' },
    { q: "Summarise today's financial news", a: 'Aggregate tone across the feed, category concentration, most-referenced instruments and the leading stories.' },
  ];

  return (
    <section id="ai" className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="label-xs mb-2 text-[var(--accent)]">FinSphere AI</p>
            <h2 className="text-balance text-[26px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
              An assistant that computes, rather than guesses
            </h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              FinSphere AI is not a language model bolted onto a chat box. It classifies your question and runs
              the corresponding analysis against live terminal state — quotes, technicals, fundamentals, your
              portfolio and the news feed. Every figure it reports comes from the same engines that power the
              rest of the platform, so the numbers always reconcile.
            </p>

            <ul className="mt-5 space-y-2">
              {[
                'Structured attachments — quote tables, metric grids and charts alongside prose',
                'Portfolio-aware: reads your real holdings for risk and attribution questions',
                'Conversation history, saved analyses, copy and export to report',
                'Explicitly educational — never presents itself as investment advice',
              ].map((point) => (
                <li key={point} className="flex gap-2 text-[12.5px] text-[var(--text-secondary)]">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--up)]" aria-hidden />
                  {point}
                </li>
              ))}
            </ul>

            <LinkButton href="/assistant" variant="primary" size="lg" className="mt-6" leftIcon={<Sparkles className="h-3.5 w-3.5" />}>
              Try the assistant
            </LinkButton>
          </div>

          <div className="panel overflow-hidden">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-3 py-2">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden />
              <span className="text-[12px] font-semibold">FinSphere AI</span>
              <Badge tone="accent" className="ml-auto px-1 py-0 text-[8px]">Beta</Badge>
            </div>
            <div className="space-y-3 p-3">
              {examples.map((ex) => (
                <div key={ex.q}>
                  <div className="flex justify-end">
                    <p className="max-w-[85%] rounded-lg rounded-br-sm border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-[12px] text-[var(--text-primary)]">
                      {ex.q}
                    </p>
                  </div>
                  <div className="mt-1.5 flex gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[var(--accent-border)] bg-[var(--accent-soft)]">
                      <Sparkles className="h-2.5 w-2.5 text-[var(--accent)]" aria-hidden />
                    </span>
                    <p className="text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">{ex.a}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="border-t border-[var(--border-subtle)] px-3 py-2 text-[9.5px] text-[var(--text-tertiary)]">
              Educational information from simulated data. Not investment advice.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function PortfolioSection() {
  const holdings = useLiveQuotes(['AAPL', 'MSFT', 'NVDA', 'RELIANCE', 'TCS', 'BTC']);

  return (
    <section className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="order-2 panel overflow-hidden lg:order-1">
            <div className="border-b border-[var(--border-subtle)] px-3 py-2">
              <span className="text-[12px] font-semibold">Global Growth Book</span>
            </div>
            <div className="grid grid-cols-3 gap-px bg-[var(--border-subtle)]">
              {[
                ['Total Value', '$1.42M', undefined],
                ['Total Return', '+34.82%', 'up'],
                ['Risk Score', '48/100', undefined],
              ].map(([label, value, tone]) => (
                <div key={label} className="bg-[var(--bg-panel)] px-3 py-2.5">
                  <p className="label-xs">{label}</p>
                  <p className={cn('num mt-0.5 text-[15px] font-bold', tone === 'up' ? 'text-up' : 'text-[var(--text-primary)]')}>
                    {value}
                  </p>
                </div>
              ))}
            </div>
            <table className="w-full text-[11.5px]">
              <tbody>
                {holdings.map((q) => (
                  <tr key={q.symbol} className="border-b border-[var(--border-subtle)] last:border-0">
                    <td className="px-3 py-1.5 font-semibold text-[var(--text-primary)]">{q.symbol}</td>
                    <td className="px-2 py-1.5 text-[var(--text-tertiary)]">
                      <Sparkline data={getSeries(q.symbol, '3M')} width={56} height={16} />
                    </td>
                    <td className="num px-2 py-1.5 text-right text-[var(--text-secondary)]">
                      {formatPrice(q.price, q.currency)}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <ChangePill value={q.changePercent} size="xs" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="order-1 lg:order-2">
            <p className="label-xs mb-2 text-[var(--accent)]">Portfolio Analytics</p>
            <h2 className="text-balance text-[26px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
              A ledger that actually reconciles
            </h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              Positions are derived by replaying your transaction ledger with average-cost basis. Realised and
              unrealised profit, dividend income and brokerage fees all fall out of the same calculation, so
              editing a single transaction correctly reprices the entire book.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {[
                ['Attribution', 'Best and worst performers, weight and contribution'],
                ['Allocation', 'By asset, sector, country and asset class'],
                ['Risk', 'Volatility, beta, Sharpe, drawdown, diversification'],
                ['Benchmark', 'Indexed performance path and per-holding correlation'],
              ].map(([title, desc]) => (
                <div key={title} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5">
                  <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">{title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-tertiary)]">{desc}</p>
                </div>
              ))}
            </div>

            <LinkButton href="/portfolio" variant="secondary" size="lg" className="mt-6" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Explore the portfolio module
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}

function ReportSection() {
  const sections = [
    'Cover page', 'Executive summary', 'Market overview', 'Asset analysis',
    'Charts', 'Financial statements', 'Technical analysis', 'News summary',
    'Risk analysis', 'Findings', 'Conclusion', 'Disclaimer',
  ];

  return (
    <section id="reports" className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-[1240px]">
        <SectionHeading
          eyebrow="Research Reporting"
          title="Client-ready documents in one click"
          description="Nine report types producing a branded multi-page vector PDF — crisp at any zoom, correct in print, with every figure traced back to the terminal."
        />

        <div className="mt-10 grid items-center gap-10 lg:grid-cols-2">
          {/* Cover mock */}
          <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-lg border border-[var(--border-strong)] shadow-[var(--shadow-modal)]">
            <div className="h-1 bg-[var(--accent)]" />
            <div className="bg-[#0c0e13] p-6">
              <div className="flex items-center gap-2">
                <span className="relative flex h-6 w-6 items-center justify-center">
                  <span className="absolute inset-0 rounded-full border border-[var(--accent)]" />
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                </span>
                <span className="text-[12px] font-bold text-white">FinSphere Pro</span>
              </div>
              <p className="mt-1 text-[7.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                Global Market Intelligence Platform
              </p>

              <p className="mt-12 text-[21px] font-bold leading-tight text-white">
                NVDA — Company Analysis Report
              </p>
              <div className="mt-2 h-0.5 w-12 bg-[var(--accent)]" />
              <p className="mt-3 text-[10px] leading-snug text-slate-400">
                Comprehensive equity research covering valuation, growth, technical positioning and risk.
              </p>

              <dl className="mt-14 grid grid-cols-2 gap-3 border-t border-slate-700 pt-4">
                {[
                  ['Report Type', 'Company Analysis'],
                  ['Period', '02 Jul — 02 Aug 2026'],
                  ['Prepared By', 'Alex Morgan'],
                  ['Timeframe', '1Y'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[6.5px] font-semibold uppercase tracking-wider text-[var(--accent)]">{k}</dt>
                    <dd className="text-[9px] font-medium text-slate-200">{v}</dd>
                  </div>
                ))}
              </dl>

              <p className="mt-8 text-[6.5px] text-slate-500">
                Simulated demo data — not for real trading.
              </p>
            </div>
          </div>

          <div>
            <p className="label-xs mb-2">Every report includes</p>
            <div className="grid grid-cols-2 gap-1.5">
              {sections.map((s) => (
                <div key={s} className="flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5 text-[11.5px] text-[var(--text-secondary)]">
                  <Check className="h-3 w-3 shrink-0 text-[var(--up)]" aria-hidden />
                  {s}
                </div>
              ))}
            </div>

            <p className="mt-4 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              Export as PDF, download the underlying data as CSV, print directly, save the configuration to your
              library, or share a link that reopens the exact same report setup.
            </p>

            <LinkButton href="/reports" variant="primary" size="lg" className="mt-5" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Open the report generator
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}

function SecuritySection() {
  const items = [
    { icon: <Lock className="h-4 w-4" />, title: 'Row-level security', body: 'When Supabase is configured, every table enforces RLS policies so a user can only read and write their own records. No application-layer filtering to get wrong.' },
    { icon: <Database className="h-4 w-4" />, title: 'Local-first Demo Mode', body: 'Without credentials, everything persists to your browser only. Nothing leaves your device, and there is no account to compromise.' },
    { icon: <ShieldCheck className="h-4 w-4" />, title: 'Role-based access', body: 'Four roles with distinct capability sets, enforced consistently across navigation, routes and actions from a single permission map.' },
    { icon: <Icons.FileWarning className="h-4 w-4" />, title: 'Clear disclosure', body: 'Simulated-data notices appear on asset pages, in reports, on the trading simulator and in the footer. Nothing pretends to be a live feed.' },
  ];

  return (
    <section className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-[1240px]">
        <SectionHeading
          eyebrow="Security & Transparency"
          title="Built to be inspected"
          description="Security posture and data provenance stated plainly, because a financial platform that is vague about either is not worth trusting."
        />
        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {items.map((it) => (
            <div key={it.title} className="panel flex gap-3 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-panel-2)] text-[var(--accent)]">
                {it.icon}
              </span>
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">{it.title}</h3>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-tertiary)]">{it.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-[1240px]">
        <SectionHeading
          eyebrow="Testimonials"
          title="How people use it"
          description="Illustrative feedback from the analysts, portfolio managers and educators the platform is designed for."
        />
        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="panel p-4">
              <div className="mb-2 flex gap-0.5" aria-label="Five out of five">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" aria-hidden />
                ))}
              </div>
              <blockquote className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                &ldquo;{t.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-3 flex items-center gap-2.5 border-t border-[var(--border-subtle)] pt-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[10px] font-bold text-[var(--accent)]">
                  {initials(t.name)}
                </span>
                <span>
                  <span className="block text-[12px] font-semibold text-[var(--text-primary)]">{t.name}</span>
                  <span className="block text-[10.5px] text-[var(--text-tertiary)]">{t.role} · {t.company}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-4 text-center text-[10.5px] text-[var(--text-tertiary)]">
          Testimonials are illustrative and represent intended use cases for this demonstration platform.
        </p>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-[1240px]">
        <SectionHeading
          eyebrow="Pricing"
          title="Start free, upgrade when the depth pays for itself"
          description="Every plan includes the full terminal. Higher tiers unlock unlimited workspaces, advanced screening and research-grade reporting."
        />

        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {PRICING_TIERS.map((tier) => (
            <div
              key={tier.name}
              className={cn(
                'panel relative flex flex-col p-5',
                tier.highlighted && 'border-[var(--accent-border)] ring-1 ring-[var(--accent-border)]',
              )}
            >
              {tier.highlighted && (
                <Badge tone="accent" className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                  Most popular
                </Badge>
              )}
              <h3 className="text-[15px] font-bold text-[var(--text-primary)]">{tier.name}</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">{tier.description}</p>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="num text-[30px] font-bold text-[var(--text-primary)]">{tier.price}</span>
                <span className="text-[11.5px] text-[var(--text-tertiary)]">{tier.cadence}</span>
              </div>

              <ul className="mt-4 flex-1 space-y-1.5">
                {tier.features.map((f) => (
                  <li key={f} className="flex gap-1.5 text-[12px] text-[var(--text-secondary)]">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-[var(--up)]" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>

              <LinkButton
                href={tier.href}
                variant={tier.highlighted ? 'primary' : 'secondary'}
                size="lg"
                fullWidth
                className="mt-5"
              >
                {tier.cta}
              </LinkButton>
            </div>
          ))}
        </div>

        <p className="mt-4 text-center text-[10.5px] text-[var(--text-tertiary)]">
          Pricing is illustrative. This is a demonstration platform — no payment is processed and every feature
          is available in the free demo terminal.
        </p>
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="border-t border-[var(--border-subtle)] px-4 py-16">
      <div className="mx-auto max-w-3xl">
        <SectionHeading
          eyebrow="FAQ"
          title="Frequently asked questions"
          description="The things people ask before they trust a financial platform with their analysis."
        />

        <div className="mt-8 space-y-2">
          {FAQ_ITEMS.map((item, i) => (
            <div key={item.question} className="panel overflow-hidden">
              <button
                type="button"
                onClick={() => setOpen(open === i ? null : i)}
                aria-expanded={open === i}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-hover)]"
              >
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">{item.question}</span>
                <ChevronDown
                  className={cn('h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform', open === i && 'rotate-180')}
                  aria-hidden
                />
              </button>
              {open === i && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <p className="border-t border-[var(--border-subtle)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                    {item.answer}
                  </p>
                </motion.div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta({ onLaunch }: { onLaunch: () => void }) {
  return (
    <section className="relative overflow-hidden border-t border-[var(--border-subtle)] px-4 py-20">
      <div className="absolute inset-0 grid-bg opacity-40" aria-hidden />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.12] blur-[120px]"
        style={{ background: 'radial-gradient(circle, #f5a623 0%, transparent 70%)' }}
        aria-hidden
      />
      <div className="relative mx-auto max-w-2xl text-center">
        <h2 className="text-balance text-[28px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[36px]">
          Open the terminal. No account, no card, no wait.
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          The demo account arrives with a funded multi-asset portfolio, three watchlists, live alerts and a
          paper-trading book — everything you need to evaluate the platform properly in five minutes.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <Button variant="primary" size="lg" onClick={onLaunch} leftIcon={<Play className="h-3.5 w-3.5" />} className="px-6">
            Launch Demo Terminal
          </Button>
          <LinkButton href="/register" variant="secondary" size="lg" className="px-6">
            Create Free Account
          </LinkButton>
        </div>
        <p className="mx-auto mt-8 max-w-xl text-[10px] leading-relaxed text-[var(--text-tertiary)]">
          {DISCLAIMER_TEXT}
        </p>
      </div>
    </section>
  );
}
