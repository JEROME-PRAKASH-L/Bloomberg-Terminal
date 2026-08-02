-- =============================================================================
-- FinSphere Pro — Seed Data
--
-- Populates the reference tables with a representative slice of the instrument
-- universe so a fresh Supabase project is immediately useful. The application
-- itself does not depend on these rows: the market engine generates everything
-- it needs at runtime. These exist so SQL consumers and BI tools have something
-- to query.
--
-- Run after schema.sql.
-- =============================================================================

-- ---- Assets ----------------------------------------------------------------
insert into public.assets
  (symbol, name, type, exchange, country, currency, sector, industry, market_cap,
   beta, pe_ratio, dividend_yield, employees, ceo, founded, headquarters, website, description, peers, tags)
values
  ('AAPL', 'Apple Inc.', 'stock', 'NASDAQ', 'US', 'USD', 'Technology', 'Consumer Electronics',
   3420000000000, 1.21, 34.8, 0.44, 164000, 'Timothy D. Cook', 1976, 'Cupertino, California, USA', 'apple.com',
   'Designs, manufactures and markets smartphones, personal computers, tablets, wearables and accessories, and operates a large services franchise.',
   '{MSFT,GOOGL,DELL}', '{mega-cap,dividend}'),

  ('MSFT', 'Microsoft Corporation', 'stock', 'NASDAQ', 'US', 'USD', 'Technology', 'Software — Infrastructure',
   3110000000000, 0.92, 36.1, 0.72, 228000, 'Satya Nadella', 1975, 'Redmond, Washington, USA', 'microsoft.com',
   'Develops and licenses software, cloud infrastructure and productivity platforms spanning Azure, Microsoft 365, Dynamics, GitHub and gaming.',
   '{AAPL,GOOGL,ORCL}', '{mega-cap,cloud,AI}'),

  ('NVDA', 'NVIDIA Corporation', 'stock', 'NASDAQ', 'US', 'USD', 'Technology', 'Semiconductors',
   3280000000000, 1.68, 58.4, 0.03, 29600, 'Jen-Hsun Huang', 1993, 'Santa Clara, California, USA', 'nvidia.com',
   'Supplies accelerated computing platforms for AI training and inference, data-centre networking, visualisation, gaming and automotive autonomy.',
   '{AMD,INTC,AVGO}', '{AI,semis,momentum}'),

  ('GOOGL', 'Alphabet Inc. Class A', 'stock', 'NASDAQ', 'US', 'USD', 'Communication Services', 'Internet Content & Information',
   2140000000000, 1.04, 24.6, 0.48, 181000, 'Sundar Pichai', 1998, 'Mountain View, California, USA', 'abc.xyz',
   'Operates Google Search, YouTube, Android, Chrome and Google Cloud alongside the Other Bets portfolio.',
   '{META,MSFT,AMZN}', '{mega-cap,advertising}'),

  ('AMZN', 'Amazon.com, Inc.', 'stock', 'NASDAQ', 'US', 'USD', 'Consumer Discretionary', 'Internet Retail',
   1980000000000, 1.15, 42.3, 0, 1525000, 'Andrew R. Jassy', 1994, 'Seattle, Washington, USA', 'amazon.com',
   'Runs global e-commerce marketplaces, logistics, advertising, subscriptions and Amazon Web Services.',
   '{WMT,GOOGL,MSFT}', '{mega-cap,cloud,retail}'),

  ('JPM', 'JPMorgan Chase & Co.', 'stock', 'NYSE', 'US', 'USD', 'Financials', 'Banks — Diversified',
   634000000000, 1.09, 12.8, 2.05, 316043, 'James Dimon', 1799, 'New York, New York, USA', 'jpmorganchase.com',
   'The largest US bank by assets, operating consumer banking, corporate and investment banking, and asset & wealth management.',
   '{BAC,C,WFC}', '{bank,dividend}'),

  ('RELIANCE', 'Reliance Industries Limited', 'stock', 'NSE', 'IN', 'INR', 'Energy', 'Oil & Gas Refining',
   19850000000000, 1.02, 27.4, 0.35, 389000, 'Mukesh D. Ambani', 1966, 'Mumbai, Maharashtra, India', 'ril.com',
   'India''s largest private-sector conglomerate spanning oil-to-chemicals, retail, digital services and new energy.',
   '{ONGC,BPCL,IOC}', '{nifty50,conglomerate}'),

  ('TCS', 'Tata Consultancy Services Limited', 'stock', 'NSE', 'IN', 'INR', 'Technology', 'IT Services',
   14620000000000, 0.72, 31.2, 1.62, 601546, 'K. Krithivasan', 1968, 'Mumbai, Maharashtra, India', 'tcs.com',
   'India''s largest IT services exporter, delivering consulting, cloud migration, AI engineering and business process services.',
   '{INFY,WIPRO,HCLTECH}', '{nifty50,IT,dividend}'),

  ('HDFCBANK', 'HDFC Bank Limited', 'stock', 'NSE', 'IN', 'INR', 'Financials', 'Private Sector Bank',
   12680000000000, 0.94, 18.6, 1.17, 213000, 'Sashidhar Jagdishan', 1994, 'Mumbai, Maharashtra, India', 'hdfcbank.com',
   'India''s largest private-sector bank by assets, offering retail and wholesale banking and a leading credit-card franchise.',
   '{ICICIBANK,KOTAKBANK,SBIN}', '{nifty50,bank}'),

  ('INFY', 'Infosys Limited', 'stock', 'NSE', 'IN', 'INR', 'Technology', 'IT Services',
   7820000000000, 0.79, 28.4, 2.28, 317240, 'Salil S. Parekh', 1981, 'Bengaluru, Karnataka, India', 'infosys.com',
   'Provides digital transformation, consulting and outsourcing services with AI and cloud modernisation platforms.',
   '{TCS,WIPRO,HCLTECH}', '{nifty50,IT,dividend}'),

  ('SPX', 'S&P 500 Index', 'index', 'CBOE', 'US', 'USD', 'Broad Market', 'Large-Cap Blend',
   48200000000000, 1.00, 27.4, 1.31, null, null, null, null, null,
   'A capitalisation-weighted index of 500 leading US listed companies.', '{}', '{benchmark}'),

  ('NIFTY', 'NIFTY 50 Index', 'index', 'NSE', 'IN', 'INR', 'Broad Market', 'Large-Cap Blend',
   215000000000000, 1.00, 22.8, 1.24, null, null, null, null, null,
   'The flagship benchmark of the National Stock Exchange of India, comprising 50 large-cap companies.', '{}', '{benchmark,India}'),

  ('BTC', 'Bitcoin', 'crypto', 'CRYPTO', 'GLOBAL', 'USD', 'Digital Assets', 'Store of Value',
   1280000000000, 2.10, null, 0, null, null, 2009, null, null,
   'The original decentralised digital currency, secured by proof-of-work and capped at 21 million units.',
   '{ETH,SOL}', '{layer-1,store-of-value}'),

  ('ETH', 'Ethereum', 'crypto', 'CRYPTO', 'GLOBAL', 'USD', 'Digital Assets', 'Smart Contract Platform',
   312000000000, 2.40, null, 3.2, null, null, 2015, null, null,
   'A programmable blockchain supporting smart contracts and the largest decentralised finance ecosystem.',
   '{SOL,BTC}', '{layer-1,defi,staking}'),

  ('XAUUSD', 'Gold Spot', 'commodity', 'COMEX', 'GLOBAL', 'USD', 'Commodities', 'Precious Metals',
   0, 0.11, null, 0, null, null, null, null, null,
   'Spot gold priced per troy ounce — the pre-eminent monetary metal and inflation hedge.', '{}', '{metals,haven}'),

  ('WTI', 'Crude Oil WTI', 'commodity', 'NYMEX', 'US', 'USD', 'Commodities', 'Energy',
   0, 0.88, null, 0, null, null, null, null, null,
   'West Texas Intermediate light sweet crude, the US benchmark grade delivered at Cushing, Oklahoma.', '{}', '{energy,cyclical}'),

  ('EURUSD', 'Euro / US Dollar', 'forex', 'FX', 'EU', 'USD', 'Currencies', 'Major Pair',
   0, 0.20, null, 0, null, null, null, null, null,
   'The most heavily traded currency pair globally.', '{}', '{major}'),

  ('USDINR', 'US Dollar / Indian Rupee', 'forex', 'FX', 'IN', 'INR', 'Currencies', 'Emerging Pair',
   0, 0.10, null, 0, null, null, null, null, null,
   'The US dollar quoted against the Indian rupee, closely managed by RBI intervention.', '{}', '{emerging,India}'),

  ('US10Y', 'US 10-Year Treasury Note', 'bond', 'GOVT', 'US', 'USD', 'Fixed Income', 'Sovereign',
   0, 0.10, null, 3.92, null, null, null, null, null,
   'The global risk-free benchmark yield, anchoring discount rates worldwide.', '{}', '{sovereign,benchmark}'),

  ('SPY', 'SPDR S&P 500 ETF Trust', 'etf', 'NYSEARCA', 'US', 'USD', 'Broad Market', 'Large Blend ETF',
   562000000000, 1.00, 27.1, 1.28, null, null, 1993, null, null,
   'The oldest and most heavily traded US exchange-traded fund, tracking the S&P 500 index.', '{QQQ,VTI}', '{ETF,core}')
on conflict (symbol) do update set
  name = excluded.name,
  market_cap = excluded.market_cap,
  pe_ratio = excluded.pe_ratio,
  updated_at = now();

-- ---- Economic events -------------------------------------------------------
insert into public.economic_events (name, country, type, event_date, event_time, importance, previous, forecast, unit, description)
values
  ('Federal Funds Rate Decision', 'US', 'Interest Rate', current_date + 12, '18:00', 'high', '5.25%', '5.00%', '%',
   'The Federal Open Market Committee announces its target range for the federal funds rate.'),
  ('CPI (YoY)', 'US', 'Inflation', current_date + 5, '12:30', 'high', '2.9%', '2.8%', '%',
   'Headline consumer price inflation, the most closely watched measure of US price pressures.'),
  ('Non-Farm Payrolls', 'US', 'Employment', current_date + 3, '12:30', 'high', '175K', '180K', 'K',
   'Net change in paid US employees excluding farm workers.'),
  ('RBI Repo Rate Decision', 'IN', 'Interest Rate', current_date + 8, '04:30', 'high', '6.50%', '6.25%', '%',
   'The Reserve Bank of India Monetary Policy Committee announces the policy repo rate.'),
  ('CPI Inflation (YoY)', 'IN', 'Inflation', current_date + 6, '12:00', 'high', '4.8%', '4.6%', '%',
   'Headline consumer price inflation for India, the RBI''s primary policy target.'),
  ('ECB Deposit Facility Rate', 'EU', 'Interest Rate', current_date + 20, '12:15', 'high', '3.50%', '3.25%', '%',
   'The European Central Bank''s policy rate decision for the euro area.'),
  ('GDP Growth Rate (QoQ)', 'US', 'GDP', current_date + 25, '12:30', 'high', '2.8%', '2.6%', '%',
   'Annualised quarter-on-quarter change in US real gross domestic product.'),
  ('ISM Manufacturing PMI', 'US', 'Manufacturing', current_date + 1, '14:00', 'medium', '47.8', '48.2', 'index',
   'Survey of manufacturing purchasing managers; readings above 50 indicate expansion.')
on conflict do nothing;

-- ---- Sample news -----------------------------------------------------------
insert into public.news_articles (slug, headline, summary, body, source, author, category, sentiment, sentiment_score, related_symbols, read_minutes, trending)
values
  ('global-equities-advance-breadth-broadens',
   'Global equities advance as breadth broadens',
   'Major benchmarks closed higher with advancing issues comfortably outnumbering decliners across the tracked universe.',
   'Risk assets firmed across major venues. Market internals showed advancing issues outnumbering decliners, a distribution that argues for continued participation beyond the mega-cap complex.' || chr(10) || chr(10) ||
   'Cross-asset signals were broadly consistent. Traders will focus next on the upcoming data calendar and the tone of central bank communication.',
   'FinSphere Newsroom', 'A. Krishnan', 'Global Markets', 'positive', 0.62, '{SPX,NDX,DJI}', 4, true),

  ('treasury-yields-ease-ten-year',
   'Treasury yields ease with the 10-year below 4%',
   'The benchmark 10-year yield moved lower, resetting discount rates across risk assets.',
   'The US 10-year Treasury yield settled below four percent. Lower yields typically support equity multiples, with long-duration growth names most sensitive.' || chr(10) || chr(10) ||
   'Rate strategists pointed to the supply calendar and incoming inflation data as the proximate drivers.',
   'Macro Observer', 'M. Delacroix', 'Economy', 'positive', 0.41, '{US10Y,US2Y,TLT}', 5, false),

  ('nifty-closes-higher-banks-lead',
   'NIFTY 50 closes higher as banks lead the advance',
   'India''s benchmark index gained with the banking gauge outperforming the broader market.',
   'The NIFTY 50 settled higher, with the Bank NIFTY outperforming the broader benchmark. Domestic institutional flows remained supportive, offsetting foreign portfolio outflows.' || chr(10) || chr(10) ||
   'Market participants are watching the currency, the monsoon trajectory and the pace of government capital expenditure.',
   'Dalal Street Digest', 'P. Bhattacharya', 'India Markets', 'positive', 0.55, '{NIFTY,HDFCBANK,RELIANCE}', 4, true)
on conflict (slug) do nothing;

-- =============================================================================
-- END OF SEED
-- =============================================================================
