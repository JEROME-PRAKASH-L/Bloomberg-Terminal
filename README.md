# FinSphere Pro — Global Market Intelligence Platform

A production-grade, institutional-style market terminal built with Next.js 15, React 19,
TypeScript and Tailwind CSS v4. FinSphere Pro delivers real-time-style quotes, professional
charting, portfolio analytics, screening, news, an analytical assistant, paper trading and
PDF/CSV reporting — across 27 pages and 10 API routes.

The product runs **fully functional with zero configuration**. Supabase is optional: when
credentials are absent the app transparently switches to Demo Mode, a localStorage-backed
persistence adapter with complete feature parity.

---

## Table of contents

- [Highlights](#highlights)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Supabase setup (optional)](#supabase-setup-optional)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Market data engine](#market-data-engine)
- [Roles and permissions](#roles-and-permissions)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [API reference](#api-reference)
- [Design system](#design-system)
- [Deployment to Vercel](#deployment-to-vercel)
- [Scripts](#scripts)
- [Accessibility, performance, security](#accessibility-performance-security)
- [Disclaimer](#disclaimer)

---

## Highlights

| Area | What it does |
| --- | --- |
| **Dashboard** | 20 draggable/reorderable widgets — indices, movers, watchlist, portfolio snapshot, heat map, news, calendar, sentiment gauge, breadth, sector performance, FX, crypto, commodities, bond yields, alerts and more. Layouts persist per user. |
| **Command bar** | `Ctrl/⌘ K` or `/` opens a fuzzy search over 136 instruments, 23 commands and every page. Keyboard-first with scored ranking (exact › prefix › substring › subsequence). |
| **Markets** | Global overview with breadth, sentiment, sector heat, movers and index board; per-asset pages with charting, fundamentals, technicals, news, peers and analyst data. |
| **Charts** | Hand-built SVG engine: candlestick / OHLC / line / area, SMA, EMA, Bollinger bands, support & resistance, volume, RSI and MACD sub-panes, crosshair with OHLCV readout, drag-to-zoom and fullscreen. |
| **Watchlists** | Multiple named lists, inline quotes, sparklines, drag reorder, alert creation, CSV export. |
| **Portfolio** | Average-cost ledger replay, unrealised/realised P&L, allocation donuts, performance history, benchmark correlation, weighted-covariance risk (volatility, beta, Sharpe, Sortino, max drawdown, VaR₉₅), dividend history. |
| **Screener** | 18 filters across price, valuation, growth, technicals and fundamentals, 8 presets, saved screens, sortable results, CSV export. |
| **News** | 160-article pool with polarity matched to actual tape direction, sentiment tagging, symbol/topic/source filters, and article detail pages. |
| **AI assistant** | Intent-classified analyst over 21 intents. Every number it quotes is computed live from terminal state — market summaries, stock analysis, comparisons, portfolio risk, sector reads, plus 8 educational explainers. |
| **Heat map** | Squarified treemap (Bruls/Huizing/van Wijk) by market cap with sector grouping and multiple colour metrics. |
| **Forex / Crypto / Commodities** | Dedicated boards with cross-rate matrix, dominance metrics, contract specs and curve context. |
| **Economic calendar** | 33 recurring macro releases on realistic cadences plus earnings dates, filterable by impact, country and window. |
| **Alerts** | Price, % change, volume, technical and news alerts with an evaluation loop feeding the notification centre. |
| **Compare** | Up to 6 instruments side by side: normalised performance, valuation bars, radar scoring, correlation. |
| **Reports** | Vector PDF generation (jsPDF + autotable) with cover page, running headers, embedded price charts and statement tables; CSV export everywhere. |
| **Paper trading** | Market/limit/stop orders, open-order processing, positions, USD-denominated account with FX conversion, order history. |
| **Admin** | User management, role assignment, content moderation, platform metrics — gated by RBAC. |

---

## Tech stack

- **Next.js 15.5** (App Router, Route Groups, Server Components where appropriate)
- **React 19** + **TypeScript 5.7** (strict)
- **Tailwind CSS v4** (`@theme` tokens + CSS custom properties, `@tailwindcss/postcss`)
- **Zustand 5** with `persist` middleware — domain-scoped stores
- **Supabase** (`@supabase/ssr`, `@supabase/supabase-js`) for auth + Postgres, optional
- **Recharts** for portfolio/comparison visualisations; a bespoke SVG engine for price charts
- **Framer Motion** for panel transitions and animated numbers
- **Lucide React** for iconography
- **jsPDF + jspdf-autotable** for report generation (dynamically imported)
- **date-fns**, **clsx**, **tailwind-merge**

---

## Quick start

Requirements: **Node.js ≥ 20** and npm.

```bash
git clone <repository-url>
cd finsphere-pro
npm install
npm run dev
```

Open <http://localhost:3000>.

No `.env.local` is required to run the app. On the login page press
**Launch Demo Terminal** to sign in instantly as a seeded Portfolio Manager
(`demo@finspherepro.io`) with three watchlists, a funded multi-asset portfolio with a real
transaction ledger, live alerts, notifications and a paper-trading account.

You can also register a local account from `/register` — in Demo Mode credentials are stored
in the browser, so pick any email and password (8+ characters).

---

## Environment variables

Copy the template and fill in only what you need:

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Supabase project URL. Absent ⇒ Demo Mode. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Supabase anon/publishable key. |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Server-only key for admin operations. **Never expose to the browser.** |
| `NEXT_PUBLIC_SITE_URL` | No | Canonical origin, used for auth redirects and metadata. |
| `NEXT_PUBLIC_APP_NAME` | No | Display name in the shell and reports. |
| `NEXT_PUBLIC_MARKET_SEED` | No | Master seed for the deterministic market simulator. Changing it produces a completely different but internally consistent synthetic market. |
| `NEXT_PUBLIC_TICK_INTERVAL_MS` | No | Live-price tick cadence in milliseconds (default `2500`). |
| `MARKET_DATA_LIVE` | No | `on` by default. Set to `off` to run entirely on the simulator. |
| `MARKET_DATA_TTL_MS` | No | Freshness window for upstream responses (default `20000`). |
| `MARKET_DATA_TIMEOUT_MS` | No | Per-request upstream timeout (default `8000`). |
| `FINNHUB_API_KEY` | No | Optional. Routes US equities/ETFs to Finnhub instead of Yahoo. |
| `NEXT_PUBLIC_LIVE_REFRESH_MS` | No | Browser re-poll cadence for real prices (default `30000`). |

## Live market data

**Prices are real.** Quotes are fetched from public providers with no API key
required, and overlaid onto the deterministic engine:

| Asset class | Provider | Key needed |
| --- | --- | --- |
| Crypto | CoinGecko | No |
| Forex | Frankfurter (ECB reference fixings) | No |
| US equities & ETFs | Finnhub when `FINNHUB_API_KEY` is set, else Yahoo | No (optional) |
| Indices, Indian equities, commodities, treasury yields | Yahoo Finance | No |

The simulator is never removed — it is the **fallback**. Every quote is built
from the deterministic engine first, then a provider result is overlaid on top
where one exists. So a rate limit, an outage or an unmapped symbol degrades the
*accuracy* of a number, never the availability of the page.

Three rules hold the overlay together:

1. **Provenance is never mixed inside one figure.** A day change is computed
   only when the provider supplies both the price and the previous close.
   Subtracting a simulated close from a real price would invent a move that
   never happened, so with no real reference the change is reported as zero.
2. **Everything downstream of price is recomputed** — day change, market
   capitalisation, P/E — so a real price is never printed beside a stale
   derived figure.
3. **Every row is labelled.** Responses carry `source: 'live' | 'simulated'`
   and the provider name per row, plus an aggregate `source` and `liveCount` in
   `meta`. The UI renders this as a badge in the top bar and on each asset page,
   so a reader never has to guess which they are looking at.

`GET /api/health` reports which providers are currently responding.

> **Still not suitable for trading.** Free endpoints are delayed, rate-limited
> and offered without warranty or uptime guarantee, and anything a provider does
> not cover remains simulated — fundamentals, news, the economic calendar and
> analyst data are generated throughout. Use this for demonstration and
> education, not for real trading, valuation or any regulatory purpose.

Both Supabase public variables must be present for cloud mode; if either is missing the app
falls back to Demo Mode rather than failing.

---

## Supabase setup (optional)

Cloud mode adds real authentication and cross-device persistence. The schema is
self-contained in `supabase/`.

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql`. It creates:
   - 17 tables (`profiles`, `watchlists`, `watchlist_items`, `portfolios`, `holdings`,
     `transactions`, `alerts`, `notifications`, `saved_screens`, `reports`, `chat_sessions`,
     `chat_messages`, `paper_accounts`, `paper_orders`, `paper_positions`,
     `dashboard_layouts`, `audit_log`, plus supporting enums)
   - `updated_at` triggers and a `handle_new_user` trigger that provisions a profile row on
     signup
   - **Row Level Security enabled on every table**, with the four owner-scoped policies
     generated in a `DO` loop so no table can be left unprotected
   - an `is_admin()` `SECURITY DEFINER` helper plus admin override policies
   - the `latest_prices` and `portfolio_position_summary` convenience views
3. Optionally run `supabase/seed.sql` to populate reference data.
4. In **Authentication → URL Configuration**, add your site URL and
   `<site>/auth/callback` as a redirect URL.
5. Copy the project URL and anon key into `.env.local` and restart the dev server.

See `supabase/README.md` for table-by-table notes and the RLS policy matrix.

---

## Project structure

```
src/
├─ app/
│  ├─ (marketing)/          Landing-adjacent pages: about, contact, privacy, terms
│  ├─ (auth)/               login, register, forgot-password
│  ├─ (terminal)/           The authenticated terminal shell
│  │  ├─ dashboard/         Widget grid
│  │  ├─ markets/           Overview + [symbol] asset detail
│  │  ├─ watchlists/  portfolio/  screener/  news/ + news/[id]
│  │  ├─ heatmap/  forex/  crypto/  commodities/  calendar/
│  │  ├─ alerts/  compare/  reports/  trading/  assistant/
│  │  └─ profile/  settings/  admin/
│  ├─ api/                  10 JSON routes (market, ai, contact, health)
│  ├─ globals.css           Design tokens, utilities, animations
│  ├─ layout.tsx            Root layout + metadata
│  └─ page.tsx              Landing page
├─ components/
│  ├─ ui/                   Button, Panel, Badge, Skeleton, DataTable, Modal, Tabs,
│  │                        Input/Select/Textarea/Toggle/RangeSlider, Dropdown, Tooltip,
│  │                        EmptyState
│  ├─ layout/               TerminalShell, Sidebar, Topbar, Ticker, CommandPalette,
│  │                        NewsPanel, AiPanel, NotificationCentre, ToastHost,
│  │                        KeyboardShortcuts, AuthGuard, ErrorBoundary, …
│  ├─ charts/               PriceChart (SVG engine), Sparkline, RatioBar, GaugeArc
│  ├─ market/  news/  ai/  portfolio/   Feature components
│  └─ widgets/              WIDGET_REGISTRY — all 20 dashboard widgets
├─ lib/
│  ├─ market/               The data engine (see below)
│  ├─ store/                Zustand stores: auth, workspace, ui, ticker, chat
│  ├─ ai/engine.ts          Intent classifier + analysis handlers
│  ├─ export/               csv.ts, pdf.ts, reportTypes.ts, summary.ts
│  ├─ supabase/             Browser + server clients, middleware helpers
│  ├─ demo/seed.ts          Demo Mode seed state
│  ├─ api/respond.ts        Response envelopes and param parsing
│  ├─ utils/                cn, formatters
│  └─ constants.ts          Navigation, shortcuts, currencies, config
├─ hooks/useMarketData.ts   Subscription hooks over the tick store
└─ types/                   market.ts, app.ts
supabase/                   schema.sql, seed.sql, README.md
```

Components are written once and reused everywhere: every table in the product is a
`DataTable`, every card is a `Panel`, every dialog is a `Modal`, every number is formatted by
`lib/utils/format.ts`.

---

## Architecture

**Rendering.** Route groups separate the marketing surface, the auth surface and the terminal
shell so each gets its own chrome without duplicated layout code. Pages that only need static
structure render on the server; anything reading live state is a client component.

**State.** Five domain-scoped Zustand stores, each persisted independently:

- `auth` — session, profile, role, permissions, credential adapter
- `workspace` — watchlists, portfolios, alerts, notifications, saved screens, reports,
  dashboard layouts, paper trading, comparison basket, recents
- `ui` — theme, panel visibility, command palette, toasts, modals
- `ticker` — the single live-price loop
- `chat` — assistant sessions and message history

**Live prices.** One interval drives the entire application. Components subscribe through
`useMarketData`, so a 200-row table costs a single timer, not 200.

**Hydration safety.** Every value is a pure function of a seed, so server and client produce
byte-identical markup. Wall-clock reads — market open/closed status, relative timestamps, live
ticks — are confined to post-mount effects behind a `useMounted()` guard.

**Persistence.** `auth` and `workspace` talk to an adapter interface. With Supabase configured
it is the Postgres-backed implementation; without, it is the localStorage implementation. No
feature branches on which one is active.

**Authorisation.** A single `ROLE_PERMISSIONS` map is the source of truth. `hasPermission()`
gates navigation items, `AuthGuard` gates routes, and actions re-check before mutating. RLS
enforces the same boundaries at the database level.

---

## Market data engine

`src/lib/market/` generates a complete, internally consistent global market from a seed —
no external API keys, no rate limits, no flaky demos, and identical output on every machine.

- **`random.ts`** — FNV-1a hash + mulberry32 PRNG. `rngFor('AAPL', 'daily', day)` returns a
  deterministic stream, so the same symbol always yields the same history.
- **`universe.ts`** — 136 instruments: 36 US equities, 30 Indian equities, 14 indices, 8 ETFs,
  16 cryptocurrencies, 12 FX pairs, 12 commodities, 8 sovereign bonds — with sector, currency,
  exchange, country and profile metadata.
- **`series.ts`** — geometric Brownian motion with regime-switching volatility and jump events,
  affinely rescaled so the final close lands exactly on the session anchor. Intraday bars are
  generated by a Brownian bridge clamped inside the daily OHLC envelope.
- **`indicators.ts`** — SMA, EMA, WMA, RSI, MACD, Bollinger, ATR, VWAP, stochastic, OBV,
  support/resistance, an aggregate ±100 technical score, and risk statistics (annualised
  volatility, max drawdown, Sharpe, Sortino, VaR₉₅, correlation).
- **`quotes.ts`** — exchange session windows and live market status, movers, sector
  performance, breadth, a 7-signal sentiment gauge, bond yields, curve spreads, macro
  indicators, heat-map nodes and crypto dominance.
- **`fundamentals.ts`** — income statement, balance sheet and cash-flow that reconcile with
  each other, key statistics, dividends, earnings history, analyst ratings, ownership,
  insiders, ESG and risk analysis.
- **`news.ts` / `calendar.ts`** — headlines whose polarity matches the actual tape, and macro
  events on realistic release cadences.
- **`fx.ts`** — cross rates triangulated through USD, so a single account balance can span
  instruments quoted in INR, JPY, EUR and USD without silently mixing units.

---

## Roles and permissions

| Role | Capabilities |
| --- | --- |
| **Individual Investor** | Track holdings, build watchlists, generate personal reports. |
| **Financial Analyst** | Advanced screening, comparison tooling, research-grade reporting. |
| **Portfolio Manager** | Full portfolio construction, risk analytics and attribution. |
| **Administrator** | Platform administration, user management, content operations. |

The demo account is a Portfolio Manager, so `/admin` correctly shows "Access restricted".
Switch roles from **Profile → Role** to explore the admin surface.

---

## Keyboard shortcuts

| Key | Action | | Key | Action |
| --- | --- | --- | --- | --- |
| `Ctrl/⌘ K` or `/` | Command bar | | `d` | Dashboard |
| `?` | Shortcut reference | | `m` | Markets |
| `a` | Toggle AI panel | | `w` | Watchlists |
| `f` | Toggle news feed | | `p` | Portfolio |
| `b` | Toggle sidebar | | `s` | Screener |
| `g` | Toggle theme | | `n` | News |
| `Esc` | Close overlays | | `r` | Reports |
| `↑ ↓ Enter` | Navigate results | | `h` | Heat map |
| | | | `c` | Compare |
| | | | `e` | Calendar |
| | | | `t` | Trading |

Single-key shortcuts are suppressed while focus is inside an input, textarea, select or
contenteditable element.

---

## API reference

All routes return `{ ok: true, data }` or `{ ok: false, error }` with an appropriate status.

| Route | Method | Description |
| --- | --- | --- |
| `/api/health` | GET | Service status and engine metadata |
| `/api/market/quotes` | GET | Quotes for `?symbols=AAPL,MSFT` |
| `/api/market/overview` | GET | Indices, breadth, sentiment, movers, sectors |
| `/api/market/history` | GET | OHLCV for `?symbol=&timeframe=` |
| `/api/market/fundamentals` | GET | Statements, statistics, ratings for `?symbol=` |
| `/api/market/search` | GET | Ranked symbol/command search for `?q=` |
| `/api/market/screener` | GET | Screen results from filter query params |
| `/api/market/news` | GET | Filtered headlines (`symbol`, `category`, `sentiment`, `limit`) |
| `/api/market/calendar` | GET | Economic events (`from`, `to`, `impact`, `country`) |
| `/api/ai` | GET / POST | Suggested prompts / submit an assistant message |
| `/api/contact` | POST | Validating contact submission (422 on invalid input) |

---

## Design system

Tokens live in `src/app/globals.css` under `@theme` and are switchable via
`:root[data-theme='light']`.

- **Surfaces** — near-black canvas, charcoal panels, hairline borders, layered shadows
- **Accent** — amber/gold for focus, selection and brand emphasis
- **Semantics** — green for gains, red for losses, applied consistently to text, fills,
  badges and flash animations
- **Typography** — compact UI scale with tabular-lining numerals (`.num`) so columns align
- **Motion** — price flash, ticker scroll, shimmer skeletons, pulse dots, fade-up entrances,
  all disabled under `prefers-reduced-motion`

---

## Deployment to Vercel

`vercel.json` is committed with the framework preset, build command and API cache headers, so
deployment is a two-minute job.

### Option A — Vercel dashboard

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Go to [vercel.com/new](https://vercel.com/new) and **Import** the repository.
3. Vercel detects Next.js automatically. Leave the defaults:
   - Framework preset: **Next.js**
   - Build command: `next build`
   - Output directory: `.next`
   - Install command: `npm install`
4. **Environment Variables** — optional. For cloud mode add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (mark as sensitive; Production only)
   - `NEXT_PUBLIC_SITE_URL` → your production URL, e.g. `https://finsphere-pro.vercel.app`

   Skip all of them to deploy in Demo Mode — the build succeeds and every feature works.
5. Click **Deploy**.

### Option B — Vercel CLI

```bash
npm i -g vercel
vercel login
vercel            # preview deployment
vercel --prod     # production deployment
```

Add variables with `vercel env add NEXT_PUBLIC_SUPABASE_URL production` (repeat per key), then
redeploy.

### After deploying

- If you configured Supabase, add the production origin and `<origin>/auth/callback` to
  **Authentication → URL Configuration** in the Supabase dashboard.
- Set `NEXT_PUBLIC_SITE_URL` to the production URL so auth redirects and metadata resolve
  correctly.
- `vercel.json` pins the `bom1` region and caches `/api/*` for 15s with a 60s
  stale-while-revalidate window. Change `regions` to the edge nearest your users.
- Verify the deployment with `curl https://<your-domain>/api/health`.

### Build verification

Reproduce the production build locally before deploying:

```bash
npm run typecheck   # tsc --noEmit, strict
npm run build       # next build
npm start           # serve the production bundle on :3000
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Next.js lint |
| `npm run typecheck` | TypeScript strict check, no emit |

---

## Accessibility, performance, security

**Accessibility** — semantic landmarks, keyboard reachability throughout, focus-visible rings
on every interactive element, focus trapping and scroll locking in modals, `aria-live` on
toasts and price updates, labelled form controls, `prefers-reduced-motion` support, and
contrast tuned for extended screen time in both themes.

**Performance** — one shared tick interval, memoised selectors, virtualisation-friendly table
rendering, dynamic `import()` for jsPDF so the reports page ships 16.9 kB instead of 163 kB,
route-level code splitting, and skeletons in place of layout-shifting spinners.

**Security** — security headers in `next.config.ts`, RLS on every Supabase table with
owner-scoped policies generated exhaustively, service-role key confined to server code,
validated and typed API inputs, no secrets in client bundles, and `AuthGuard` plus
permission checks on every gated route and action.

---

## Disclaimer

FinSphere Pro is an independent market intelligence platform. All market data displayed is
simulated or delayed and is provided for demonstration and educational purposes only. Nothing
on this platform constitutes investment advice, a recommendation, or an offer to buy or sell
any security. FinSphere Pro is not affiliated with, endorsed by, or connected to any existing
financial data provider or terminal vendor. Always conduct your own research and consult a
licensed financial adviser before making investment decisions.

---

## Licence

Provided as-is for demonstration purposes.
