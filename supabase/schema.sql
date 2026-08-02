-- =============================================================================
-- FinSphere Pro — Database Schema
-- PostgreSQL / Supabase
--
-- Run order:
--   1. schema.sql   (this file — tables, indexes, triggers, RLS policies)
--   2. seed.sql     (optional reference data)
--
-- Design notes
--   * Every user-owned table carries `user_id uuid` referencing auth.users and
--     has RLS enabled with policies scoped to auth.uid(). Isolation is enforced
--     by the database, not by application code, so an application bug cannot
--     leak another user's rows.
--   * Monetary quantities use numeric(20,8) — wide enough for fractional crypto
--     positions and large INR notionals without floating-point drift.
--   * `updated_at` is maintained by a trigger rather than by clients.
--   * Reference tables (assets, asset_prices, news_articles, economic_events)
--     are world-readable and writable only by the service role, since the
--     market engine — not end users — populates them.
-- =============================================================================

-- ----------------------------------------------------------------------------
-- Extensions
-- ----------------------------------------------------------------------------
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Enumerated types
-- ----------------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('investor', 'analyst', 'portfolio_manager', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type account_status as enum ('active', 'suspended', 'pending');
exception when duplicate_object then null; end $$;

do $$ begin
  create type asset_type as enum ('stock', 'etf', 'index', 'crypto', 'forex', 'commodity', 'bond');
exception when duplicate_object then null; end $$;

do $$ begin
  create type transaction_type as enum ('buy', 'sell', 'dividend', 'split', 'deposit', 'withdrawal');
exception when duplicate_object then null; end $$;

do $$ begin
  create type alert_type as enum (
    'price_above', 'price_below', 'percent_move', 'volume_above',
    'news', 'earnings', 'technical', 'portfolio_pl', 'economic_event'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type alert_status as enum ('active', 'triggered', 'paused', 'expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_kind as enum ('alert', 'news', 'system', 'portfolio', 'earnings', 'report');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_severity as enum ('info', 'success', 'warning', 'critical');
exception when duplicate_object then null; end $$;

do $$ begin
  create type report_type as enum (
    'daily_market', 'weekly_market', 'company_analysis', 'portfolio_performance',
    'technical_analysis', 'economic_outlook', 'sector_analysis', 'asset_comparison', 'watchlist'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_side as enum ('buy', 'sell');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_kind as enum ('market', 'limit', 'stop');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum ('open', 'filled', 'cancelled', 'rejected', 'expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type sentiment_label as enum ('positive', 'neutral', 'negative');
exception when duplicate_object then null; end $$;

do $$ begin
  create type event_importance as enum ('low', 'medium', 'high');
exception when duplicate_object then null; end $$;

do $$ begin
  create type feedback_status as enum ('new', 'in_progress', 'resolved');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Shared trigger: maintain updated_at
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 1. USER PROFILES
-- =============================================================================
create table if not exists public.profiles (
  id                        uuid primary key references auth.users(id) on delete cascade,
  email                     text not null,
  full_name                 text not null default 'Trader',
  role                      user_role not null default 'investor',
  avatar_url                text,
  phone                     text,
  country                   text not null default 'US',
  preferred_currency        text not null default 'USD',
  preferred_market          text not null default 'GLOBAL',
  language                  text not null default 'en-GB',
  theme                     text not null default 'dark',
  is_demo                   boolean not null default false,
  status                    account_status not null default 'active',
  notification_preferences  jsonb not null default '{
    "priceAlerts": true, "newsAlerts": true, "earningsAlerts": true,
    "portfolioAlerts": true, "economicEvents": true,
    "email": false, "push": true, "digestFrequency": "realtime"
  }'::jsonb,
  dashboard_preferences     jsonb not null default '{
    "refreshIntervalMs": 2500, "compactMode": false, "showTicker": true,
    "showNewsPanel": true, "defaultTimeframe": "3M", "numberFormat": "international"
  }'::jsonb,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  last_seen_at              timestamptz not null default now(),

  constraint profiles_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint profiles_theme_valid  check (theme in ('dark', 'light', 'system'))
);

create index if not exists profiles_role_idx      on public.profiles (role);
create index if not exists profiles_status_idx    on public.profiles (status);
create index if not exists profiles_last_seen_idx on public.profiles (last_seen_at desc);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile row automatically whenever an auth user is created.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data ->> 'role')::user_role, 'investor')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 2. REFERENCE DATA — assets and prices
-- =============================================================================
create table if not exists public.assets (
  symbol               text primary key,
  name                 text not null,
  type                 asset_type not null,
  exchange             text not null,
  country              text not null,
  currency             text not null default 'USD',
  sector               text,
  industry             text,
  market_cap           numeric(24,2),
  shares_outstanding   numeric(24,2),
  beta                 numeric(8,4),
  pe_ratio             numeric(10,2),
  eps                  numeric(12,4),
  dividend_yield       numeric(8,4) default 0,
  employees            integer,
  ceo                  text,
  founded              integer,
  headquarters         text,
  website              text,
  description          text,
  peers                text[] default '{}',
  tags                 text[] default '{}',
  is_featured          boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists assets_type_idx     on public.assets (type);
create index if not exists assets_country_idx  on public.assets (country);
create index if not exists assets_sector_idx   on public.assets (sector);
create index if not exists assets_exchange_idx on public.assets (exchange);
create index if not exists assets_cap_idx      on public.assets (market_cap desc nulls last);
create index if not exists assets_featured_idx on public.assets (is_featured) where is_featured;
create index if not exists assets_name_trgm_idx on public.assets using gin (to_tsvector('english', name));

create trigger assets_set_updated_at
  before update on public.assets
  for each row execute function public.set_updated_at();

create table if not exists public.asset_prices (
  id           bigserial primary key,
  symbol       text not null references public.assets(symbol) on delete cascade,
  ts           timestamptz not null,
  open         numeric(20,8) not null,
  high         numeric(20,8) not null,
  low          numeric(20,8) not null,
  close        numeric(20,8) not null,
  volume       numeric(24,2) not null default 0,
  interval     text not null default '1d',
  created_at   timestamptz not null default now(),

  constraint asset_prices_unique unique (symbol, ts, interval),
  constraint asset_prices_ohlc_sane check (high >= low and high >= open and high >= close
                                           and low <= open and low <= close)
);

create index if not exists asset_prices_symbol_ts_idx on public.asset_prices (symbol, ts desc);
create index if not exists asset_prices_interval_idx  on public.asset_prices (interval, ts desc);

-- =============================================================================
-- 3. WATCHLISTS
-- =============================================================================
create table if not exists public.watchlists (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  description  text,
  color        text not null default '#f5a623',
  is_default   boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint watchlists_name_length check (char_length(name) between 1 and 80)
);

create index if not exists watchlists_user_idx on public.watchlists (user_id, created_at desc);
-- At most one default list per user.
create unique index if not exists watchlists_one_default_per_user
  on public.watchlists (user_id) where is_default;

create trigger watchlists_set_updated_at
  before update on public.watchlists
  for each row execute function public.set_updated_at();

create table if not exists public.watchlist_items (
  id            uuid primary key default gen_random_uuid(),
  watchlist_id  uuid not null references public.watchlists(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  symbol        text not null,
  position      integer not null default 0,
  note          text,
  target_price  numeric(20,8),
  added_price   numeric(20,8),
  added_at      timestamptz not null default now(),

  constraint watchlist_items_unique unique (watchlist_id, symbol),
  constraint watchlist_items_target_positive check (target_price is null or target_price > 0)
);

create index if not exists watchlist_items_list_idx   on public.watchlist_items (watchlist_id, position);
create index if not exists watchlist_items_symbol_idx on public.watchlist_items (symbol);
create index if not exists watchlist_items_user_idx   on public.watchlist_items (user_id);

-- =============================================================================
-- 4. PORTFOLIOS
-- =============================================================================
create table if not exists public.portfolios (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  name              text not null,
  description       text,
  base_currency     text not null default 'USD',
  cash              numeric(20,2) not null default 0,
  benchmark_symbol  text not null default 'SPX',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint portfolios_name_length check (char_length(name) between 1 and 80)
);

create index if not exists portfolios_user_idx on public.portfolios (user_id, created_at desc);

create trigger portfolios_set_updated_at
  before update on public.portfolios
  for each row execute function public.set_updated_at();

-- Explicit holdings, used by the "quick add" path where no ledger exists.
create table if not exists public.portfolio_holdings (
  id                   uuid primary key default gen_random_uuid(),
  portfolio_id         uuid not null references public.portfolios(id) on delete cascade,
  user_id              uuid not null references auth.users(id) on delete cascade,
  symbol               text not null,
  quantity             numeric(20,8) not null,
  avg_cost             numeric(20,8) not null,
  fees                 numeric(20,2) not null default 0,
  first_purchase_date  date not null default current_date,
  notes                text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint portfolio_holdings_unique   unique (portfolio_id, symbol),
  constraint portfolio_holdings_positive check (quantity > 0 and avg_cost >= 0)
);

create index if not exists portfolio_holdings_portfolio_idx on public.portfolio_holdings (portfolio_id);
create index if not exists portfolio_holdings_user_idx      on public.portfolio_holdings (user_id);

create trigger portfolio_holdings_set_updated_at
  before update on public.portfolio_holdings
  for each row execute function public.set_updated_at();

-- The transaction ledger is the source of truth for valuation.
create table if not exists public.transactions (
  id            uuid primary key default gen_random_uuid(),
  portfolio_id  uuid not null references public.portfolios(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  symbol        text not null,
  type          transaction_type not null,
  quantity      numeric(20,8) not null,
  price         numeric(20,8) not null,
  fees          numeric(20,2) not null default 0,
  date          date not null default current_date,
  notes         text,
  created_at    timestamptz not null default now(),

  constraint transactions_quantity_positive check (quantity > 0),
  constraint transactions_price_positive    check (price >= 0),
  constraint transactions_fees_positive     check (fees >= 0)
);

create index if not exists transactions_portfolio_idx on public.transactions (portfolio_id, date desc);
create index if not exists transactions_symbol_idx    on public.transactions (symbol);
create index if not exists transactions_user_idx      on public.transactions (user_id, date desc);
create index if not exists transactions_type_idx      on public.transactions (type);

-- =============================================================================
-- 5. ALERTS AND NOTIFICATIONS
-- =============================================================================
create table if not exists public.alerts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  symbol        text,
  type          alert_type not null,
  threshold     numeric(20,8) not null default 0,
  condition     text,
  note          text,
  status        alert_status not null default 'active',
  repeat        boolean not null default false,
  last_value    numeric(20,8),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  triggered_at  timestamptz
);

create index if not exists alerts_user_idx    on public.alerts (user_id, created_at desc);
create index if not exists alerts_symbol_idx  on public.alerts (symbol) where symbol is not null;
create index if not exists alerts_active_idx  on public.alerts (status) where status = 'active';

create trigger alerts_set_updated_at
  before update on public.alerts
  for each row execute function public.set_updated_at();

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        notification_kind not null default 'system',
  title       text not null,
  body        text not null,
  symbol      text,
  href        text,
  severity    notification_severity not null default 'info',
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists notifications_user_idx   on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where not read;

-- =============================================================================
-- 6. NEWS
-- =============================================================================
create table if not exists public.news_articles (
  id                uuid primary key default gen_random_uuid(),
  slug              text unique,
  headline          text not null,
  summary           text not null,
  body              text not null,
  source            text not null,
  author            text,
  category          text not null,
  sentiment         sentiment_label not null default 'neutral',
  sentiment_score   numeric(6,3) not null default 0,
  related_symbols   text[] not null default '{}',
  image_url         text,
  read_minutes      integer not null default 3,
  trending          boolean not null default false,
  published_at      timestamptz not null default now(),
  created_at        timestamptz not null default now(),

  constraint news_sentiment_score_range check (sentiment_score between -1 and 1)
);

create index if not exists news_published_idx  on public.news_articles (published_at desc);
create index if not exists news_category_idx   on public.news_articles (category, published_at desc);
create index if not exists news_sentiment_idx  on public.news_articles (sentiment);
create index if not exists news_trending_idx   on public.news_articles (trending) where trending;
create index if not exists news_symbols_idx    on public.news_articles using gin (related_symbols);
create index if not exists news_search_idx     on public.news_articles
  using gin (to_tsvector('english', headline || ' ' || summary));

create table if not exists public.saved_articles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  article_id  uuid not null references public.news_articles(id) on delete cascade,
  saved_at    timestamptz not null default now(),

  constraint saved_articles_unique unique (user_id, article_id)
);

create index if not exists saved_articles_user_idx on public.saved_articles (user_id, saved_at desc);

-- =============================================================================
-- 7. ECONOMIC CALENDAR
-- =============================================================================
create table if not exists public.economic_events (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  country      text not null,
  type         text not null,
  event_date   date not null,
  event_time   time not null default '00:00',
  importance   event_importance not null default 'medium',
  previous     text,
  forecast     text,
  actual       text,
  unit         text,
  impact       sentiment_label,
  description  text,
  created_at   timestamptz not null default now()
);

create index if not exists economic_events_date_idx       on public.economic_events (event_date, event_time);
create index if not exists economic_events_country_idx    on public.economic_events (country, event_date);
create index if not exists economic_events_importance_idx on public.economic_events (importance, event_date);

-- =============================================================================
-- 8. REPORTS
-- =============================================================================
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null,
  type        report_type not null,
  config      jsonb not null default '{}'::jsonb,
  summary     text,
  page_count  integer not null default 0,
  size_kb     integer not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists reports_user_idx on public.reports (user_id, created_at desc);
create index if not exists reports_type_idx on public.reports (type);

-- =============================================================================
-- 9. DASHBOARD LAYOUTS AND SAVED SCREENS
-- =============================================================================
create table if not exists public.dashboard_layouts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  widgets     jsonb not null default '[]'::jsonb,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists dashboard_layouts_user_idx on public.dashboard_layouts (user_id);
create unique index if not exists dashboard_layouts_one_default_per_user
  on public.dashboard_layouts (user_id) where is_default;

create trigger dashboard_layouts_set_updated_at
  before update on public.dashboard_layouts
  for each row execute function public.set_updated_at();

create table if not exists public.saved_screens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  filters     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists saved_screens_user_idx on public.saved_screens (user_id, created_at desc);

-- =============================================================================
-- 10. AI CHAT HISTORY
-- =============================================================================
create table if not exists public.chat_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null default 'New conversation',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists chat_sessions_user_idx on public.chat_sessions (user_id, updated_at desc);

create trigger chat_sessions_set_updated_at
  before update on public.chat_sessions
  for each row execute function public.set_updated_at();

create table if not exists public.chat_messages (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.chat_sessions(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         text not null,
  content      text not null,
  attachments  jsonb not null default '[]'::jsonb,
  intent       text,
  saved        boolean not null default false,
  created_at   timestamptz not null default now(),

  constraint chat_messages_role_valid check (role in ('user', 'assistant'))
);

create index if not exists chat_messages_session_idx on public.chat_messages (session_id, created_at);
create index if not exists chat_messages_user_idx    on public.chat_messages (user_id);
create index if not exists chat_messages_saved_idx   on public.chat_messages (user_id) where saved;

-- =============================================================================
-- 11. PAPER TRADING
-- =============================================================================
create table if not exists public.paper_accounts (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  starting_balance  numeric(20,2) not null default 100000,
  cash              numeric(20,2) not null default 100000,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint paper_accounts_one_per_user unique (user_id)
);

create trigger paper_accounts_set_updated_at
  before update on public.paper_accounts
  for each row execute function public.set_updated_at();

create table if not exists public.paper_orders (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid not null references public.paper_accounts(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  symbol           text not null,
  side             order_side not null,
  kind             order_kind not null default 'market',
  quantity         numeric(20,8) not null,
  limit_price      numeric(20,8),
  stop_price       numeric(20,8),
  filled_price     numeric(20,8),
  filled_quantity  numeric(20,8) not null default 0,
  status           order_status not null default 'open',
  fees             numeric(20,2) not null default 0,
  reject_reason    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint paper_orders_quantity_positive check (quantity > 0),
  constraint paper_orders_limit_requires_price
    check (kind <> 'limit' or limit_price is not null),
  constraint paper_orders_stop_requires_price
    check (kind <> 'stop' or stop_price is not null)
);

create index if not exists paper_orders_account_idx on public.paper_orders (account_id, created_at desc);
create index if not exists paper_orders_open_idx    on public.paper_orders (status) where status = 'open';
create index if not exists paper_orders_user_idx    on public.paper_orders (user_id);

create trigger paper_orders_set_updated_at
  before update on public.paper_orders
  for each row execute function public.set_updated_at();

create table if not exists public.paper_positions (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.paper_accounts(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  symbol      text not null,
  quantity    numeric(20,8) not null,
  avg_price   numeric(20,8) not null,
  opened_at   timestamptz not null default now(),

  constraint paper_positions_unique   unique (account_id, symbol),
  constraint paper_positions_positive check (quantity > 0 and avg_price >= 0)
);

create index if not exists paper_positions_account_idx on public.paper_positions (account_id);

create table if not exists public.paper_closed_trades (
  id                   uuid primary key default gen_random_uuid(),
  account_id           uuid not null references public.paper_accounts(id) on delete cascade,
  user_id              uuid not null references auth.users(id) on delete cascade,
  symbol               text not null,
  quantity             numeric(20,8) not null,
  entry_price          numeric(20,8) not null,
  exit_price           numeric(20,8) not null,
  realized_pl          numeric(20,2) not null,
  realized_pl_percent  numeric(10,4) not null,
  fees                 numeric(20,2) not null default 0,
  opened_at            timestamptz not null,
  closed_at            timestamptz not null default now()
);

create index if not exists paper_closed_trades_account_idx on public.paper_closed_trades (account_id, closed_at desc);
create index if not exists paper_closed_trades_user_idx    on public.paper_closed_trades (user_id);

-- =============================================================================
-- 12. FEEDBACK
-- =============================================================================
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete set null,
  name        text not null,
  email       text not null,
  subject     text not null,
  message     text not null,
  category    text not null default 'other',
  status      feedback_status not null default 'new',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists feedback_status_idx on public.feedback (status, created_at desc);

create trigger feedback_set_updated_at
  before update on public.feedback
  for each row execute function public.set_updated_at();

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

-- Helper: is the current user an administrator?
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

alter table public.profiles            enable row level security;
alter table public.watchlists          enable row level security;
alter table public.watchlist_items     enable row level security;
alter table public.portfolios          enable row level security;
alter table public.portfolio_holdings  enable row level security;
alter table public.transactions        enable row level security;
alter table public.alerts              enable row level security;
alter table public.notifications       enable row level security;
alter table public.saved_articles      enable row level security;
alter table public.reports             enable row level security;
alter table public.dashboard_layouts   enable row level security;
alter table public.saved_screens       enable row level security;
alter table public.chat_sessions       enable row level security;
alter table public.chat_messages       enable row level security;
alter table public.paper_accounts      enable row level security;
alter table public.paper_orders        enable row level security;
alter table public.paper_positions     enable row level security;
alter table public.paper_closed_trades enable row level security;
alter table public.feedback            enable row level security;
alter table public.assets              enable row level security;
alter table public.asset_prices        enable row level security;
alter table public.news_articles       enable row level security;
alter table public.economic_events     enable row level security;

-- ---- Profiles ---------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

-- ---- Generic owner-scoped policies -----------------------------------------
-- Applied uniformly to every table carrying user_id.
do $$
declare
  t text;
  owner_tables text[] := array[
    'watchlists', 'watchlist_items', 'portfolios', 'portfolio_holdings',
    'transactions', 'alerts', 'notifications', 'saved_articles', 'reports',
    'dashboard_layouts', 'saved_screens', 'chat_sessions', 'chat_messages',
    'paper_accounts', 'paper_orders', 'paper_positions', 'paper_closed_trades'
  ];
begin
  foreach t in array owner_tables loop
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select using (auth.uid() = user_id)', t);

    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_insert_own" on public.%1$I for insert with check (auth.uid() = user_id)', t);

    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_update_own" on public.%1$I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);

    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_delete_own" on public.%1$I for delete using (auth.uid() = user_id)', t);
  end loop;
end $$;

-- ---- Reference data: readable by everyone, writable by service role only ----
drop policy if exists "assets_public_read" on public.assets;
create policy "assets_public_read" on public.assets for select using (true);

drop policy if exists "assets_admin_write" on public.assets;
create policy "assets_admin_write" on public.assets
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "asset_prices_public_read" on public.asset_prices;
create policy "asset_prices_public_read" on public.asset_prices for select using (true);

drop policy if exists "news_public_read" on public.news_articles;
create policy "news_public_read" on public.news_articles for select using (true);

drop policy if exists "news_admin_write" on public.news_articles;
create policy "news_admin_write" on public.news_articles
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "events_public_read" on public.economic_events;
create policy "events_public_read" on public.economic_events for select using (true);

drop policy if exists "events_admin_write" on public.economic_events;
create policy "events_admin_write" on public.economic_events
  for all using (public.is_admin()) with check (public.is_admin());

-- ---- Feedback: anyone may submit; only admins may read or manage ------------
drop policy if exists "feedback_insert_any" on public.feedback;
create policy "feedback_insert_any" on public.feedback for insert with check (true);

drop policy if exists "feedback_admin_read" on public.feedback;
create policy "feedback_admin_read" on public.feedback
  for select using (public.is_admin() or auth.uid() = user_id);

drop policy if exists "feedback_admin_update" on public.feedback;
create policy "feedback_admin_update" on public.feedback
  for update using (public.is_admin()) with check (public.is_admin());

-- =============================================================================
-- CONVENIENCE VIEWS
-- =============================================================================

-- Latest close per symbol, for cheap quote lookups without a window scan.
create or replace view public.latest_prices as
select distinct on (symbol)
  symbol, ts, open, high, low, close, volume, interval
from public.asset_prices
where interval = '1d'
order by symbol, ts desc;

-- Aggregated portfolio position derived from the ledger. Mirrors the
-- average-cost logic implemented in src/lib/market/portfolio.ts.
create or replace view public.portfolio_position_summary as
select
  t.portfolio_id,
  t.user_id,
  t.symbol,
  sum(case when t.type = 'buy' then t.quantity
           when t.type = 'sell' then -t.quantity
           else 0 end)                                              as quantity,
  sum(case when t.type = 'buy' then t.quantity * t.price else 0 end) as gross_cost,
  sum(case when t.type = 'buy' then t.quantity else 0 end)           as bought_quantity,
  sum(t.fees)                                                        as total_fees,
  sum(case when t.type = 'dividend' then t.quantity * t.price else 0 end) as dividend_income,
  min(t.date) filter (where t.type = 'buy')                          as first_purchase_date
from public.transactions t
group by t.portfolio_id, t.user_id, t.symbol
having sum(case when t.type = 'buy' then t.quantity
                when t.type = 'sell' then -t.quantity
                else 0 end) > 0;

-- =============================================================================
-- GRANTS
-- =============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.assets, public.asset_prices, public.news_articles,
                public.economic_events, public.latest_prices to anon, authenticated;
grant all on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- =============================================================================
-- END OF SCHEMA
-- =============================================================================
