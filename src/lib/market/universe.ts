/**
 * The FinSphere Pro instrument universe.
 *
 * All figures are *simulated demo data* modelled on well-known instruments so
 * the terminal feels familiar to finance professionals. Nothing here should be
 * used for trading decisions — see the platform disclaimer.
 *
 * Records are declared in a compact tuple form and expanded into full
 * `AssetProfile` objects at module load. Market caps are expressed in the
 * asset's own currency.
 */

import type { AssetProfile, AssetType, CountryCode, Sector } from '@/types/market';
import { rngFor } from './random';

const B = 1_000_000_000;
const T = 1_000_000_000_000;
const CR = 10_000_000; // 1 crore — Indian market caps are expressed in INR

/** Compact declaration tuple. */
interface Decl {
  s: string; // symbol
  n: string; // name
  t: AssetType;
  ex: string;
  c: CountryCode;
  cur: string;
  sec: Sector;
  ind: string;
  cap: number;
  px: number;
  vol: number; // annualised volatility
  drift: number; // annualised drift
  beta: number;
  dy: number; // dividend yield %
  pe: number | null;
  emp?: number;
  ceo?: string;
  est?: number;
  hq?: string;
  web?: string;
  desc: string;
  peers?: string[];
  tags?: string[];
}

/* -------------------------------------------------------------------------- */
/*                                  US EQUITIES                                */
/* -------------------------------------------------------------------------- */

const US_STOCKS: Decl[] = [
  {
    s: 'AAPL', n: 'Apple Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Consumer Electronics', cap: 3.42 * T, px: 228.44,
    vol: 0.26, drift: 0.13, beta: 1.21, dy: 0.44, pe: 34.8, emp: 164000,
    ceo: 'Timothy D. Cook', est: 1976, hq: 'Cupertino, California, USA', web: 'apple.com',
    desc: 'Designs, manufactures and markets smartphones, personal computers, tablets, wearables and accessories worldwide, and operates a large services franchise spanning the App Store, advertising, cloud storage, payments and subscription media.',
    peers: ['MSFT', 'GOOGL', 'SSNLF', 'DELL'], tags: ['mega-cap', 'dividend', 'FAANG'],
  },
  {
    s: 'MSFT', n: 'Microsoft Corporation', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Software — Infrastructure', cap: 3.11 * T, px: 418.92,
    vol: 0.24, drift: 0.15, beta: 0.92, dy: 0.72, pe: 36.1, emp: 228000,
    ceo: 'Satya Nadella', est: 1975, hq: 'Redmond, Washington, USA', web: 'microsoft.com',
    desc: 'Develops and licenses software, cloud infrastructure and productivity platforms. Azure, Microsoft 365, Dynamics, GitHub, LinkedIn and gaming form the operating segments, with AI infrastructure now the primary capital allocation priority.',
    peers: ['AAPL', 'GOOGL', 'AMZN', 'ORCL'], tags: ['mega-cap', 'cloud', 'AI'],
  },
  {
    s: 'NVDA', n: 'NVIDIA Corporation', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Semiconductors', cap: 3.28 * T, px: 134.28,
    vol: 0.48, drift: 0.31, beta: 1.68, dy: 0.03, pe: 58.4, emp: 29600,
    ceo: 'Jen-Hsun Huang', est: 1993, hq: 'Santa Clara, California, USA', web: 'nvidia.com',
    desc: 'Supplies accelerated computing platforms for AI training and inference, data-centre networking, professional visualisation, gaming and automotive autonomy. The CUDA software ecosystem is the principal competitive moat.',
    peers: ['AMD', 'INTC', 'AVGO', 'TSM'], tags: ['AI', 'semis', 'momentum'],
  },
  {
    s: 'GOOGL', n: 'Alphabet Inc. Class A', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Communication Services', ind: 'Internet Content & Information', cap: 2.14 * T, px: 176.31,
    vol: 0.28, drift: 0.12, beta: 1.04, dy: 0.48, pe: 24.6, emp: 181000,
    ceo: 'Sundar Pichai', est: 1998, hq: 'Mountain View, California, USA', web: 'abc.xyz',
    desc: 'Operates Google Search, YouTube, Android, Chrome and Google Cloud, alongside the Other Bets portfolio spanning autonomous driving, life sciences and capital investment.',
    peers: ['META', 'MSFT', 'AMZN', 'AAPL'], tags: ['mega-cap', 'advertising', 'AI'],
  },
  {
    s: 'AMZN', n: 'Amazon.com, Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Consumer Discretionary', ind: 'Internet Retail', cap: 1.98 * T, px: 189.05,
    vol: 0.31, drift: 0.14, beta: 1.15, dy: 0, pe: 42.3, emp: 1525000,
    ceo: 'Andrew R. Jassy', est: 1994, hq: 'Seattle, Washington, USA', web: 'amazon.com',
    desc: 'Runs global e-commerce marketplaces, a first-party retail operation, logistics and fulfilment networks, advertising, subscription services and Amazon Web Services — the largest public cloud platform by revenue.',
    peers: ['WMT', 'GOOGL', 'MSFT', 'BABA'], tags: ['mega-cap', 'cloud', 'retail'],
  },
  {
    s: 'META', n: 'Meta Platforms, Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Communication Services', ind: 'Interactive Media', cap: 1.32 * T, px: 521.44,
    vol: 0.35, drift: 0.17, beta: 1.22, dy: 0.38, pe: 26.2, emp: 72400,
    ceo: 'Mark Zuckerberg', est: 2004, hq: 'Menlo Park, California, USA', web: 'meta.com',
    desc: 'Operates Facebook, Instagram, WhatsApp, Messenger and Threads, monetised principally through digital advertising, with Reality Labs pursuing mixed-reality hardware and platform investments.',
    peers: ['GOOGL', 'SNAP', 'PINS', 'NFLX'], tags: ['mega-cap', 'advertising', 'social'],
  },
  {
    s: 'TSLA', n: 'Tesla, Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Consumer Discretionary', ind: 'Automobile Manufacturers', cap: 812 * B, px: 254.11,
    vol: 0.55, drift: 0.08, beta: 2.03, dy: 0, pe: 71.5, emp: 140473,
    ceo: 'Elon R. Musk', est: 2003, hq: 'Austin, Texas, USA', web: 'tesla.com',
    desc: 'Designs and manufactures electric vehicles, battery energy storage systems and solar generation products, and is developing autonomous driving software and humanoid robotics.',
    peers: ['GM', 'F', 'RIVN', 'BYDDY'], tags: ['EV', 'high-beta', 'momentum'],
  },
  {
    s: 'BRK.B', n: 'Berkshire Hathaway Inc. Class B', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Financials', ind: 'Insurance — Diversified', cap: 985 * B, px: 456.78,
    vol: 0.17, drift: 0.10, beta: 0.86, dy: 0, pe: 15.4, emp: 396500,
    ceo: 'Warren E. Buffett', est: 1839, hq: 'Omaha, Nebraska, USA', web: 'berkshirehathaway.com',
    desc: 'A diversified holding company with wholly-owned insurance, rail, energy, manufacturing, retail and service businesses, plus a large marketable-securities portfolio.',
    peers: ['JPM', 'PGR', 'ALL', 'TRV'], tags: ['conglomerate', 'value'],
  },
  {
    s: 'JPM', n: 'JPMorgan Chase & Co.', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Financials', ind: 'Banks — Diversified', cap: 634 * B, px: 221.36,
    vol: 0.23, drift: 0.11, beta: 1.09, dy: 2.05, pe: 12.8, emp: 316043,
    ceo: 'James Dimon', est: 1799, hq: 'New York, New York, USA', web: 'jpmorganchase.com',
    desc: 'The largest US bank by assets, operating consumer and community banking, corporate and investment banking, commercial banking and asset & wealth management.',
    peers: ['BAC', 'C', 'WFC', 'GS'], tags: ['bank', 'dividend', 'systemically-important'],
  },
  {
    s: 'V', n: 'Visa Inc. Class A', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Financials', ind: 'Credit Services', cap: 552 * B, px: 281.92,
    vol: 0.20, drift: 0.12, beta: 0.94, dy: 0.74, pe: 30.2, emp: 31600,
    ceo: 'Ryan McInerney', est: 1958, hq: 'San Francisco, California, USA', web: 'visa.com',
    desc: 'Operates VisaNet, one of the world\'s largest electronic payments networks, earning service, data-processing and cross-border transaction fees.',
    peers: ['MA', 'AXP', 'PYPL', 'FIS'], tags: ['payments', 'wide-moat'],
  },
  {
    s: 'UNH', n: 'UnitedHealth Group Incorporated', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Healthcare', ind: 'Healthcare Plans', cap: 501 * B, px: 542.18,
    vol: 0.24, drift: 0.09, beta: 0.62, dy: 1.55, pe: 19.7, emp: 440000,
    ceo: 'Andrew Witty', est: 1977, hq: 'Minnetonka, Minnesota, USA', web: 'unitedhealthgroup.com',
    desc: 'Provides health benefit plans through UnitedHealthcare and health services, pharmacy benefit management and analytics through Optum.',
    peers: ['ELV', 'CVS', 'CI', 'HUM'], tags: ['healthcare', 'defensive'],
  },
  {
    s: 'JNJ', n: 'Johnson & Johnson', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Healthcare', ind: 'Drug Manufacturers — General', cap: 372 * B, px: 154.62,
    vol: 0.16, drift: 0.06, beta: 0.51, dy: 3.21, pe: 15.1, emp: 131900,
    ceo: 'Joaquin Duato', est: 1886, hq: 'New Brunswick, New Jersey, USA', web: 'jnj.com',
    desc: 'Researches, develops and markets pharmaceutical therapeutics and medical technology across oncology, immunology, neuroscience, cardiovascular and surgical categories.',
    peers: ['PFE', 'MRK', 'ABBV', 'LLY'], tags: ['dividend-aristocrat', 'defensive'],
  },
  {
    s: 'XOM', n: 'Exxon Mobil Corporation', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Energy', ind: 'Oil & Gas Integrated', cap: 512 * B, px: 116.44,
    vol: 0.27, drift: 0.07, beta: 0.88, dy: 3.36, pe: 13.9, emp: 61500,
    ceo: 'Darren W. Woods', est: 1870, hq: 'Spring, Texas, USA', web: 'corporate.exxonmobil.com',
    desc: 'Explores for and produces crude oil and natural gas, and manufactures petroleum products, chemicals and low-carbon solutions across an integrated global value chain.',
    peers: ['CVX', 'SHEL', 'BP', 'COP'], tags: ['energy', 'dividend'],
  },
  {
    s: 'WMT', n: 'Walmart Inc.', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Consumer Staples', ind: 'Discount Stores', cap: 618 * B, px: 76.92,
    vol: 0.19, drift: 0.11, beta: 0.53, dy: 1.08, pe: 30.4, emp: 2100000,
    ceo: 'C. Douglas McMillon', est: 1962, hq: 'Bentonville, Arkansas, USA', web: 'walmart.com',
    desc: 'Operates supercentres, discount stores, warehouse clubs and e-commerce platforms globally, with a fast-scaling advertising and marketplace business.',
    peers: ['COST', 'TGT', 'AMZN', 'KR'], tags: ['staples', 'defensive', 'dividend'],
  },
  {
    s: 'LLY', n: 'Eli Lilly and Company', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Healthcare', ind: 'Drug Manufacturers — General', cap: 742 * B, px: 812.55,
    vol: 0.30, drift: 0.21, beta: 0.44, dy: 0.64, pe: 68.9, emp: 43000,
    ceo: 'David A. Ricks', est: 1876, hq: 'Indianapolis, Indiana, USA', web: 'lilly.com',
    desc: 'Discovers and commercialises pharmaceuticals in diabetes, obesity, oncology, immunology and neuroscience, with incretin therapies driving the current growth cycle.',
    peers: ['NVO', 'MRK', 'PFE', 'ABBV'], tags: ['pharma', 'growth'],
  },
  {
    s: 'AVGO', n: 'Broadcom Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Semiconductors', cap: 748 * B, px: 162.11,
    vol: 0.38, drift: 0.22, beta: 1.19, dy: 1.31, pe: 44.2, emp: 37000,
    ceo: 'Hock E. Tan', est: 1961, hq: 'Palo Alto, California, USA', web: 'broadcom.com',
    desc: 'Designs semiconductor and infrastructure software solutions spanning networking, broadband, wireless, storage and enterprise software following the VMware acquisition.',
    peers: ['NVDA', 'QCOM', 'TXN', 'AMD'], tags: ['semis', 'dividend', 'AI'],
  },
  {
    s: 'AMD', n: 'Advanced Micro Devices, Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Semiconductors', cap: 241 * B, px: 148.73,
    vol: 0.47, drift: 0.16, beta: 1.72, dy: 0, pe: 102.5, emp: 26000,
    ceo: 'Lisa T. Su', est: 1969, hq: 'Santa Clara, California, USA', web: 'amd.com',
    desc: 'Develops x86 CPUs, GPUs, adaptive SoCs and FPGAs for data centre, client, gaming and embedded markets, competing directly in AI accelerators.',
    peers: ['NVDA', 'INTC', 'AVGO', 'MRVL'], tags: ['semis', 'high-beta'],
  },
  {
    s: 'INTC', n: 'Intel Corporation', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Semiconductors', cap: 92 * B, px: 21.44,
    vol: 0.44, drift: -0.06, beta: 1.31, dy: 0, pe: null, emp: 108900,
    ceo: 'Patrick P. Gelsinger', est: 1968, hq: 'Santa Clara, California, USA', web: 'intel.com',
    desc: 'Designs and manufactures microprocessors and is building a contract foundry business, funded partly through government incentive programmes.',
    peers: ['AMD', 'NVDA', 'TSM', 'MU'], tags: ['semis', 'turnaround', 'value'],
  },
  {
    s: 'NFLX', n: 'Netflix, Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Communication Services', ind: 'Entertainment', cap: 296 * B, px: 692.35,
    vol: 0.34, drift: 0.18, beta: 1.28, dy: 0, pe: 41.7, emp: 13000,
    ceo: 'Theodore A. Sarandos', est: 1997, hq: 'Los Gatos, California, USA', web: 'netflix.com',
    desc: 'Operates a subscription streaming entertainment service in over 190 countries, with an expanding advertising tier, live events and games portfolio.',
    peers: ['DIS', 'WBD', 'PARA', 'SPOT'], tags: ['streaming', 'growth'],
  },
  {
    s: 'DIS', n: 'The Walt Disney Company', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Communication Services', ind: 'Entertainment', cap: 172 * B, px: 94.82,
    vol: 0.29, drift: 0.04, beta: 1.41, dy: 0.95, pe: 36.8, emp: 225000,
    ceo: 'Robert A. Iger', est: 1923, hq: 'Burbank, California, USA', web: 'thewaltdisneycompany.com',
    desc: 'Operates entertainment studios, linear and streaming networks, theme parks, cruise lines and consumer products franchises.',
    peers: ['NFLX', 'CMCSA', 'WBD', 'PARA'], tags: ['media', 'consumer'],
  },
  {
    s: 'BAC', n: 'Bank of America Corporation', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Financials', ind: 'Banks — Diversified', cap: 312 * B, px: 40.18,
    vol: 0.26, drift: 0.08, beta: 1.32, dy: 2.59, pe: 13.4, emp: 213000,
    ceo: 'Brian T. Moynihan', est: 1904, hq: 'Charlotte, North Carolina, USA', web: 'bankofamerica.com',
    desc: 'Provides consumer banking, global wealth and investment management, global banking and global markets services.',
    peers: ['JPM', 'C', 'WFC', 'MS'], tags: ['bank', 'dividend'],
  },
  {
    s: 'GS', n: 'The Goldman Sachs Group, Inc.', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Financials', ind: 'Capital Markets', cap: 158 * B, px: 498.22,
    vol: 0.28, drift: 0.12, beta: 1.38, dy: 2.41, pe: 15.9, emp: 46500,
    ceo: 'David M. Solomon', est: 1869, hq: 'New York, New York, USA', web: 'goldmansachs.com',
    desc: 'A leading global investment bank operating in advisory, underwriting, FICC and equities market-making, and asset & wealth management.',
    peers: ['MS', 'JPM', 'SCHW', 'BLK'], tags: ['investment-bank', 'cyclical'],
  },
  {
    s: 'MA', n: 'Mastercard Incorporated', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Financials', ind: 'Credit Services', cap: 462 * B, px: 496.11,
    vol: 0.21, drift: 0.13, beta: 1.05, dy: 0.53, pe: 36.9, emp: 33400,
    ceo: 'Michael Miebach', est: 1966, hq: 'Purchase, New York, USA', web: 'mastercard.com',
    desc: 'Operates a global payments processing network connecting consumers, financial institutions, merchants and governments across more than 210 markets.',
    peers: ['V', 'AXP', 'PYPL', 'DFS'], tags: ['payments', 'wide-moat'],
  },
  {
    s: 'COST', n: 'Costco Wholesale Corporation', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Consumer Staples', ind: 'Discount Stores', cap: 392 * B, px: 884.31,
    vol: 0.21, drift: 0.14, beta: 0.78, dy: 0.52, pe: 54.6, emp: 333000,
    ceo: 'Ron M. Vachris', est: 1983, hq: 'Issaquah, Washington, USA', web: 'costco.com',
    desc: 'Operates membership warehouse clubs offering branded and private-label merchandise, with membership fee income underpinning a low-margin, high-volume retail model.',
    peers: ['WMT', 'TGT', 'BJ', 'KR'], tags: ['staples', 'quality'],
  },
  {
    s: 'PG', n: 'The Procter & Gamble Company', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Consumer Staples', ind: 'Household Products', cap: 396 * B, px: 168.24,
    vol: 0.15, drift: 0.07, beta: 0.42, dy: 2.39, pe: 27.1, emp: 108000,
    ceo: 'Jon R. Moeller', est: 1837, hq: 'Cincinnati, Ohio, USA', web: 'pg.com',
    desc: 'Manufactures and markets branded consumer packaged goods across fabric & home care, baby & feminine care, beauty, health care and grooming.',
    peers: ['UL', 'CL', 'KMB', 'CHD'], tags: ['dividend-king', 'defensive'],
  },
  {
    s: 'KO', n: 'The Coca-Cola Company', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Consumer Staples', ind: 'Beverages — Non-Alcoholic', cap: 288 * B, px: 66.88,
    vol: 0.15, drift: 0.06, beta: 0.58, dy: 2.90, pe: 25.8, emp: 79100,
    ceo: 'James Quincey', est: 1886, hq: 'Atlanta, Georgia, USA', web: 'coca-colacompany.com',
    desc: 'Markets non-alcoholic beverage concentrates and finished products through an independent bottling network spanning more than 200 countries.',
    peers: ['PEP', 'MNST', 'KDP', 'STZ'], tags: ['dividend-king', 'defensive'],
  },
  {
    s: 'CVX', n: 'Chevron Corporation', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Energy', ind: 'Oil & Gas Integrated', cap: 268 * B, px: 148.92,
    vol: 0.26, drift: 0.05, beta: 0.96, dy: 4.38, pe: 15.2, emp: 45600,
    ceo: 'Michael K. Wirth', est: 1879, hq: 'San Ramon, California, USA', web: 'chevron.com',
    desc: 'An integrated energy company engaged in upstream exploration and production, midstream transport, downstream refining and lower-carbon initiatives.',
    peers: ['XOM', 'SHEL', 'COP', 'TTE'], tags: ['energy', 'high-yield'],
  },
  {
    s: 'CRM', n: 'Salesforce, Inc.', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Software — Application', cap: 258 * B, px: 268.44,
    vol: 0.33, drift: 0.10, beta: 1.29, dy: 0.60, pe: 44.8, emp: 72000,
    ceo: 'Marc R. Benioff', est: 1999, hq: 'San Francisco, California, USA', web: 'salesforce.com',
    desc: 'Provides cloud-based customer relationship management software spanning sales, service, marketing, commerce, analytics and agentic AI platforms.',
    peers: ['MSFT', 'ORCL', 'ADBE', 'NOW'], tags: ['SaaS', 'enterprise'],
  },
  {
    s: 'ORCL', n: 'Oracle Corporation', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Software — Infrastructure', cap: 412 * B, px: 148.63,
    vol: 0.31, drift: 0.19, beta: 1.06, dy: 1.08, pe: 41.2, emp: 159000,
    ceo: 'Safra A. Catz', est: 1977, hq: 'Austin, Texas, USA', web: 'oracle.com',
    desc: 'Sells enterprise database software, cloud applications and Oracle Cloud Infrastructure, increasingly positioned around AI training capacity.',
    peers: ['MSFT', 'SAP', 'CRM', 'IBM'], tags: ['enterprise', 'cloud'],
  },
  {
    s: 'ADBE', n: 'Adobe Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Software — Application', cap: 218 * B, px: 486.92,
    vol: 0.32, drift: 0.05, beta: 1.31, dy: 0, pe: 34.1, emp: 30700,
    ceo: 'Shantanu Narayen', est: 1982, hq: 'San Jose, California, USA', web: 'adobe.com',
    desc: 'Provides creative, document and digital experience software delivered as subscriptions, with generative AI embedded across the Creative Cloud suite.',
    peers: ['CRM', 'MSFT', 'AUTODESK', 'FIGMA'], tags: ['SaaS', 'creative'],
  },
  {
    s: 'PFE', n: 'Pfizer Inc.', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Healthcare', ind: 'Drug Manufacturers — General', cap: 162 * B, px: 28.66,
    vol: 0.24, drift: -0.02, beta: 0.61, dy: 5.86, pe: 17.4, emp: 88000,
    ceo: 'Albert Bourla', est: 1849, hq: 'New York, New York, USA', web: 'pfizer.com',
    desc: 'Develops and manufactures biopharmaceutical products across vaccines, oncology, internal medicine, inflammation and rare disease.',
    peers: ['MRK', 'JNJ', 'BMY', 'ABBV'], tags: ['pharma', 'high-yield', 'value'],
  },
  {
    s: 'MRK', n: 'Merck & Co., Inc.', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Healthcare', ind: 'Drug Manufacturers — General', cap: 254 * B, px: 100.42,
    vol: 0.21, drift: 0.07, beta: 0.43, dy: 3.12, pe: 21.5, emp: 74000,
    ceo: 'Robert M. Davis', est: 1891, hq: 'Rahway, New Jersey, USA', web: 'merck.com',
    desc: 'Delivers prescription medicines, vaccines and animal health products, anchored by a leading immuno-oncology franchise.',
    peers: ['PFE', 'BMY', 'LLY', 'AZN'], tags: ['pharma', 'dividend'],
  },
  {
    s: 'BA', n: 'The Boeing Company', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Industrials', ind: 'Aerospace & Defense', cap: 108 * B, px: 176.34,
    vol: 0.41, drift: -0.04, beta: 1.52, dy: 0, pe: null, emp: 171000,
    ceo: 'Robert K. Ortberg', est: 1916, hq: 'Arlington, Virginia, USA', web: 'boeing.com',
    desc: 'Designs and manufactures commercial jetliners, defence platforms, space systems and provides global aftermarket services.',
    peers: ['LMT', 'RTX', 'GD', 'NOC'], tags: ['aerospace', 'turnaround'],
  },
  {
    s: 'CAT', n: 'Caterpillar Inc.', t: 'stock', ex: 'NYSE', c: 'US', cur: 'USD',
    sec: 'Industrials', ind: 'Farm & Heavy Construction Machinery', cap: 172 * B, px: 358.11,
    vol: 0.26, drift: 0.13, beta: 1.14, dy: 1.58, pe: 16.8, emp: 113200,
    ceo: 'D. James Umpleby III', est: 1925, hq: 'Irving, Texas, USA', web: 'caterpillar.com',
    desc: 'Manufactures construction and mining equipment, off-highway engines and industrial gas turbines, and provides financing through Cat Financial.',
    peers: ['DE', 'CMI', 'HON', 'MMM'], tags: ['industrial', 'cyclical'],
  },
  {
    s: 'PLTR', n: 'Palantir Technologies Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Technology', ind: 'Software — Infrastructure', cap: 76 * B, px: 33.24,
    vol: 0.58, drift: 0.28, beta: 2.24, dy: 0, pe: 178.4, emp: 3700,
    ceo: 'Alexander C. Karp', est: 2003, hq: 'Denver, Colorado, USA', web: 'palantir.com',
    desc: 'Builds data integration and decision platforms — Gotham, Foundry, Apollo and AIP — for government and commercial customers.',
    peers: ['SNOW', 'DDOG', 'MSFT', 'CRM'], tags: ['AI', 'high-beta', 'growth'],
  },
  {
    s: 'COIN', n: 'Coinbase Global, Inc.', t: 'stock', ex: 'NASDAQ', c: 'US', cur: 'USD',
    sec: 'Financials', ind: 'Capital Markets', cap: 58 * B, px: 232.18,
    vol: 0.72, drift: 0.19, beta: 3.12, dy: 0, pe: 48.2, emp: 3800,
    ceo: 'Brian Armstrong', est: 2012, hq: 'Remote-first, USA', web: 'coinbase.com',
    desc: 'Operates a regulated cryptoasset exchange, custody, staking and institutional prime brokerage platform, with revenue closely tied to digital-asset volatility.',
    peers: ['HOOD', 'MSTR', 'SCHW', 'MARA'], tags: ['crypto-proxy', 'high-beta'],
  },
];

/* -------------------------------------------------------------------------- */
/*                                INDIAN EQUITIES                              */
/* -------------------------------------------------------------------------- */

const IN_STOCKS: Decl[] = [
  {
    s: 'RELIANCE', n: 'Reliance Industries Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Energy', ind: 'Oil & Gas Refining', cap: 1985000 * CR, px: 2934.55,
    vol: 0.23, drift: 0.12, beta: 1.02, dy: 0.35, pe: 27.4, emp: 389000,
    ceo: 'Mukesh D. Ambani', est: 1966, hq: 'Mumbai, Maharashtra, India', web: 'ril.com',
    desc: 'India\'s largest private-sector conglomerate, spanning oil-to-chemicals, retail through Reliance Retail, digital services through Jio, and new energy investments in solar, hydrogen and storage.',
    peers: ['ONGC', 'BPCL', 'IOC', 'TATAPOWER'], tags: ['nifty50', 'conglomerate', 'large-cap'],
  },
  {
    s: 'TCS', n: 'Tata Consultancy Services Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Technology', ind: 'IT Services', cap: 1462000 * CR, px: 4042.80,
    vol: 0.21, drift: 0.10, beta: 0.72, dy: 1.62, pe: 31.2, emp: 601546,
    ceo: 'K. Krithivasan', est: 1968, hq: 'Mumbai, Maharashtra, India', web: 'tcs.com',
    desc: 'India\'s largest IT services exporter, delivering consulting, application development, cloud migration, AI engineering and business process services to global enterprises.',
    peers: ['INFY', 'WIPRO', 'HCLTECH', 'TECHM'], tags: ['nifty50', 'IT', 'dividend'],
  },
  {
    s: 'HDFCBANK', n: 'HDFC Bank Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Financials', ind: 'Private Sector Bank', cap: 1268000 * CR, px: 1668.25,
    vol: 0.22, drift: 0.09, beta: 0.94, dy: 1.17, pe: 18.6, emp: 213000,
    ceo: 'Sashidhar Jagdishan', est: 1994, hq: 'Mumbai, Maharashtra, India', web: 'hdfcbank.com',
    desc: 'India\'s largest private-sector bank by assets, offering retail and wholesale banking, treasury operations and a market-leading credit-card franchise.',
    peers: ['ICICIBANK', 'KOTAKBANK', 'AXISBANK', 'SBIN'], tags: ['nifty50', 'bank'],
  },
  {
    s: 'INFY', n: 'Infosys Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Technology', ind: 'IT Services', cap: 782000 * CR, px: 1884.40,
    vol: 0.24, drift: 0.08, beta: 0.79, dy: 2.28, pe: 28.4, emp: 317240,
    ceo: 'Salil S. Parekh', est: 1981, hq: 'Bengaluru, Karnataka, India', web: 'infosys.com',
    desc: 'Provides digital transformation, consulting and outsourcing services, with Infosys Topaz and Cobalt positioning the firm in AI and cloud modernisation.',
    peers: ['TCS', 'WIPRO', 'HCLTECH', 'LTIM'], tags: ['nifty50', 'IT', 'dividend'],
  },
  {
    s: 'ICICIBANK', n: 'ICICI Bank Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Financials', ind: 'Private Sector Bank', cap: 892000 * CR, px: 1268.90,
    vol: 0.23, drift: 0.14, beta: 1.05, dy: 0.79, pe: 18.9, emp: 141000,
    ceo: 'Sandeep Bakhshi', est: 1994, hq: 'Mumbai, Maharashtra, India', web: 'icicibank.com',
    desc: 'A diversified private-sector financial group offering banking, insurance, asset management and securities broking through subsidiaries.',
    peers: ['HDFCBANK', 'AXISBANK', 'KOTAKBANK', 'SBIN'], tags: ['nifty50', 'bank'],
  },
  {
    s: 'BHARTIARTL', n: 'Bharti Airtel Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Communication Services', ind: 'Telecom Services', cap: 968000 * CR, px: 1612.75,
    vol: 0.26, drift: 0.18, beta: 0.83, dy: 0.50, pe: 62.4, emp: 25000,
    ceo: 'Gopal Vittal', est: 1995, hq: 'New Delhi, India', web: 'airtel.in',
    desc: 'Provides mobile, broadband, enterprise connectivity, data centre and digital TV services across India, South Asia and Africa.',
    peers: ['RELIANCE', 'IDEA', 'TATACOMM'], tags: ['nifty50', 'telecom'],
  },
  {
    s: 'SBIN', n: 'State Bank of India', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Financials', ind: 'Public Sector Bank', cap: 742000 * CR, px: 832.15,
    vol: 0.27, drift: 0.15, beta: 1.18, dy: 1.64, pe: 10.8, emp: 232296,
    ceo: 'Challa Sreenivasulu Setty', est: 1955, hq: 'Mumbai, Maharashtra, India', web: 'sbi.co.in',
    desc: 'India\'s largest public-sector bank by assets and branch network, with subsidiaries in life insurance, asset management, cards and capital markets.',
    peers: ['HDFCBANK', 'ICICIBANK', 'BANKBARODA', 'PNB'], tags: ['nifty50', 'PSU', 'bank'],
  },
  {
    s: 'ITC', n: 'ITC Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Staples', ind: 'Diversified FMCG', cap: 612000 * CR, px: 489.60,
    vol: 0.19, drift: 0.09, beta: 0.61, dy: 3.28, pe: 26.1, emp: 24567,
    ceo: 'Sanjiv Puri', est: 1910, hq: 'Kolkata, West Bengal, India', web: 'itcportal.com',
    desc: 'A diversified conglomerate spanning cigarettes, packaged foods, personal care, hotels, paperboards and agri-business.',
    peers: ['HINDUNILVR', 'NESTLEIND', 'BRITANNIA', 'DABUR'], tags: ['nifty50', 'FMCG', 'high-yield'],
  },
  {
    s: 'HINDUNILVR', n: 'Hindustan Unilever Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Staples', ind: 'Household & Personal Products', cap: 588000 * CR, px: 2502.30,
    vol: 0.18, drift: 0.05, beta: 0.47, dy: 1.72, pe: 55.8, emp: 21000,
    ceo: 'Rohit Jawa', est: 1933, hq: 'Mumbai, Maharashtra, India', web: 'hul.co.in',
    desc: 'India\'s largest fast-moving consumer goods company, with leadership positions in home care, beauty & wellbeing, personal care, nutrition and ice cream.',
    peers: ['ITC', 'NESTLEIND', 'DABUR', 'GODREJCP'], tags: ['nifty50', 'FMCG', 'defensive'],
  },
  {
    s: 'LT', n: 'Larsen & Toubro Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Industrials', ind: 'Construction & Engineering', cap: 498000 * CR, px: 3620.45,
    vol: 0.25, drift: 0.16, beta: 1.21, dy: 0.96, pe: 36.2, emp: 57000,
    ceo: 'S. N. Subrahmanyan', est: 1938, hq: 'Mumbai, Maharashtra, India', web: 'larsentoubro.com',
    desc: 'India\'s largest engineering and construction group, executing infrastructure, energy, hi-tech manufacturing and defence projects, with a large IT services portfolio.',
    peers: ['SIEMENS', 'ABB', 'BHEL', 'NCC'], tags: ['nifty50', 'infrastructure', 'capex'],
  },
  {
    s: 'BAJFINANCE', n: 'Bajaj Finance Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Financials', ind: 'Non-Banking Financial Company', cap: 442000 * CR, px: 7142.60,
    vol: 0.30, drift: 0.13, beta: 1.34, dy: 0.51, pe: 29.4, emp: 59000,
    ceo: 'Rajeev Jain', est: 1987, hq: 'Pune, Maharashtra, India', web: 'bajajfinserv.in',
    desc: 'A leading non-banking financial company in consumer durable finance, personal loans, SME lending, mortgages and payments.',
    peers: ['CHOLAFIN', 'SHRIRAMFIN', 'HDFCBANK', 'MUTHOOTFIN'], tags: ['nifty50', 'NBFC', 'growth'],
  },
  {
    s: 'MARUTI', n: 'Maruti Suzuki India Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Discretionary', ind: 'Automobile Manufacturers', cap: 382000 * CR, px: 12148.90,
    vol: 0.24, drift: 0.11, beta: 0.88, dy: 1.04, pe: 26.8, emp: 42000,
    ceo: 'Hisashi Takeuchi', est: 1981, hq: 'New Delhi, India', web: 'marutisuzuki.com',
    desc: 'India\'s largest passenger vehicle manufacturer by volume, operating Arena and Nexa retail channels and expanding into hybrids and exports.',
    peers: ['TATAMOTORS', 'M&M', 'HYUNDAI', 'BAJAJ-AUTO'], tags: ['nifty50', 'auto'],
  },
  {
    s: 'TATAMOTORS', n: 'Tata Motors Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Discretionary', ind: 'Automobile Manufacturers', cap: 358000 * CR, px: 972.35,
    vol: 0.34, drift: 0.17, beta: 1.42, dy: 0.31, pe: 11.2, emp: 91811,
    ceo: 'P. B. Balaji', est: 1945, hq: 'Mumbai, Maharashtra, India', web: 'tatamotors.com',
    desc: 'Manufactures commercial and passenger vehicles in India and owns Jaguar Land Rover, with a leading domestic position in electric passenger vehicles.',
    peers: ['MARUTI', 'M&M', 'ASHOKLEY', 'EICHERMOT'], tags: ['nifty50', 'auto', 'EV'],
  },
  {
    s: 'AXISBANK', n: 'Axis Bank Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Financials', ind: 'Private Sector Bank', cap: 362000 * CR, px: 1172.80,
    vol: 0.26, drift: 0.10, beta: 1.16, dy: 0.09, pe: 13.4, emp: 104000,
    ceo: 'Amitabh Chaudhry', est: 1993, hq: 'Mumbai, Maharashtra, India', web: 'axisbank.com',
    desc: 'A private-sector bank offering retail, corporate and treasury services, with a rapidly growing digital and cards franchise.',
    peers: ['HDFCBANK', 'ICICIBANK', 'KOTAKBANK', 'INDUSINDBK'], tags: ['nifty50', 'bank'],
  },
  {
    s: 'KOTAKBANK', n: 'Kotak Mahindra Bank Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Financials', ind: 'Private Sector Bank', cap: 356000 * CR, px: 1792.15,
    vol: 0.24, drift: 0.06, beta: 0.98, dy: 0.11, pe: 18.2, emp: 105000,
    ceo: 'Ashok Vaswani', est: 1985, hq: 'Mumbai, Maharashtra, India', web: 'kotak.com',
    desc: 'A diversified financial services group spanning banking, broking, asset management, life insurance and investment banking.',
    peers: ['HDFCBANK', 'ICICIBANK', 'AXISBANK'], tags: ['nifty50', 'bank'],
  },
  {
    s: 'SUNPHARMA', n: 'Sun Pharmaceutical Industries Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Healthcare', ind: 'Pharmaceuticals', cap: 428000 * CR, px: 1784.55,
    vol: 0.23, drift: 0.15, beta: 0.66, dy: 0.75, pe: 38.6, emp: 43000,
    ceo: 'Dilip S. Shanghvi', est: 1983, hq: 'Mumbai, Maharashtra, India', web: 'sunpharma.com',
    desc: 'India\'s largest pharmaceutical company by revenue, with generics, speciality dermatology and ophthalmology franchises across the US, India and emerging markets.',
    peers: ['DRREDDY', 'CIPLA', 'DIVISLAB', 'LUPIN'], tags: ['nifty50', 'pharma'],
  },
  {
    s: 'ASIANPAINT', n: 'Asian Paints Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Materials', ind: 'Speciality Chemicals', cap: 268000 * CR, px: 2792.40,
    vol: 0.24, drift: -0.02, beta: 0.72, dy: 1.19, pe: 48.9, emp: 8500,
    ceo: 'Amit Syngle', est: 1942, hq: 'Mumbai, Maharashtra, India', web: 'asianpaints.com',
    desc: 'India\'s largest decorative paints company, expanding into home décor, waterproofing and industrial coatings.',
    peers: ['BERGEPAINT', 'PIDILITIND', 'KANSAINER'], tags: ['nifty50', 'consumer'],
  },
  {
    s: 'TITAN', n: 'Titan Company Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Discretionary', ind: 'Luxury Goods', cap: 302000 * CR, px: 3402.85,
    vol: 0.26, drift: 0.12, beta: 0.94, dy: 0.32, pe: 88.4, emp: 9000,
    ceo: 'C. K. Venkataraman', est: 1984, hq: 'Bengaluru, Karnataka, India', web: 'titancompany.in',
    desc: 'A Tata Group company operating jewellery (Tanishq), watches, eyewear and fragrance brands across a large owned retail network.',
    peers: ['KALYANKJIL', 'TRENT', 'PAGEIND'], tags: ['nifty50', 'retail', 'consumption'],
  },
  {
    s: 'WIPRO', n: 'Wipro Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Technology', ind: 'IT Services', cap: 288000 * CR, px: 548.20,
    vol: 0.26, drift: 0.06, beta: 0.82, dy: 0.18, pe: 25.4, emp: 234054,
    ceo: 'Srinivas Pallia', est: 1945, hq: 'Bengaluru, Karnataka, India', web: 'wipro.com',
    desc: 'Provides IT consulting, engineering services, cloud and cybersecurity solutions to global enterprises.',
    peers: ['TCS', 'INFY', 'HCLTECH', 'TECHM'], tags: ['nifty50', 'IT'],
  },
  {
    s: 'HCLTECH', n: 'HCL Technologies Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Technology', ind: 'IT Services', cap: 462000 * CR, px: 1702.65,
    vol: 0.23, drift: 0.11, beta: 0.76, dy: 3.16, pe: 27.1, emp: 219000,
    ceo: 'C. Vijayakumar', est: 1976, hq: 'Noida, Uttar Pradesh, India', web: 'hcltech.com',
    desc: 'Delivers digital engineering, cloud infrastructure services and software products, with a distinctive engineering R&D services franchise.',
    peers: ['TCS', 'INFY', 'WIPRO', 'LTIM'], tags: ['nifty50', 'IT', 'high-yield'],
  },
  {
    s: 'ADANIENT', n: 'Adani Enterprises Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Industrials', ind: 'Diversified Holdings', cap: 342000 * CR, px: 2984.20,
    vol: 0.46, drift: 0.10, beta: 1.78, dy: 0.05, pe: 92.4, emp: 22000,
    ceo: 'Gautam S. Adani', est: 1993, hq: 'Ahmedabad, Gujarat, India', web: 'adanienterprises.com',
    desc: 'The Adani Group\'s incubator, developing airports, roads, data centres, green hydrogen, mining and primary industries before demerging mature assets.',
    peers: ['ADANIPORTS', 'ADANIPOWER', 'LT'], tags: ['nifty50', 'high-beta', 'infrastructure'],
  },
  {
    s: 'ADANIPORTS', n: 'Adani Ports and SEZ Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Industrials', ind: 'Marine Ports & Services', cap: 302000 * CR, px: 1398.55,
    vol: 0.38, drift: 0.14, beta: 1.52, dy: 0.43, pe: 32.8, emp: 4200,
    ceo: 'Ashwani Gupta', est: 1998, hq: 'Ahmedabad, Gujarat, India', web: 'adaniports.com',
    desc: 'India\'s largest private port operator and integrated logistics provider, handling a quarter of national cargo across east and west coast terminals.',
    peers: ['ADANIENT', 'JSWINFRA', 'CONCOR'], tags: ['nifty50', 'logistics'],
  },
  {
    s: 'ULTRACEMCO', n: 'UltraTech Cement Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Materials', ind: 'Cement', cap: 312000 * CR, px: 10842.30,
    vol: 0.24, drift: 0.09, beta: 0.98, dy: 0.65, pe: 46.2, emp: 24000,
    ceo: 'K. C. Jhanwar', est: 1983, hq: 'Mumbai, Maharashtra, India', web: 'ultratechcement.com',
    desc: 'India\'s largest cement manufacturer by capacity, producing grey cement, white cement, ready-mix concrete and building products.',
    peers: ['AMBUJACEM', 'SHREECEM', 'ACC', 'DALBHARAT'], tags: ['nifty50', 'cement', 'capex'],
  },
  {
    s: 'NTPC', n: 'NTPC Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Utilities', ind: 'Power Generation', cap: 372000 * CR, px: 384.15,
    vol: 0.27, drift: 0.19, beta: 1.02, dy: 2.02, pe: 17.8, emp: 18000,
    ceo: 'Gurdeep Singh', est: 1975, hq: 'New Delhi, India', web: 'ntpc.co.in',
    desc: 'India\'s largest power generation utility, operating thermal, hydro, solar and wind capacity, with a large renewables build-out under NTPC Green.',
    peers: ['POWERGRID', 'TATAPOWER', 'ADANIPOWER'], tags: ['nifty50', 'PSU', 'utility'],
  },
  {
    s: 'ZOMATO', n: 'Zomato Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Discretionary', ind: 'Internet Retail', cap: 242000 * CR, px: 272.45,
    vol: 0.48, drift: 0.24, beta: 1.64, dy: 0, pe: 312.5, emp: 4200,
    ceo: 'Deepinder Goyal', est: 2008, hq: 'Gurugram, Haryana, India', web: 'zomato.com',
    desc: 'Operates India\'s leading food delivery marketplace, the Blinkit quick-commerce platform, dining-out reservations and B2B supplies through Hyperpure.',
    peers: ['SWIGGY', 'NYKAA', 'PAYTM', 'DMART'], tags: ['new-age', 'growth', 'high-beta'],
  },
  {
    s: 'DMART', n: 'Avenue Supermarts Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Staples', ind: 'Discount Stores', cap: 288000 * CR, px: 4428.60,
    vol: 0.28, drift: 0.03, beta: 0.84, dy: 0, pe: 98.2, emp: 13000,
    ceo: 'Neville Noronha', est: 2002, hq: 'Mumbai, Maharashtra, India', web: 'dmartindia.com',
    desc: 'Operates the DMart chain of value-retail supermarkets on an owned-store, everyday-low-price model across western and southern India.',
    peers: ['TRENT', 'ZOMATO', 'RELIANCE'], tags: ['retail', 'consumption'],
  },
  {
    s: 'TATASTEEL', n: 'Tata Steel Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Materials', ind: 'Steel', cap: 182000 * CR, px: 146.85,
    vol: 0.33, drift: 0.06, beta: 1.48, dy: 2.45, pe: 24.6, emp: 78000,
    ceo: 'T. V. Narendran', est: 1907, hq: 'Mumbai, Maharashtra, India', web: 'tatasteel.com',
    desc: 'One of the world\'s most geographically diversified steel producers, with operations in India, the UK and the Netherlands.',
    peers: ['JSWSTEEL', 'SAIL', 'HINDALCO', 'JINDALSTEL'], tags: ['nifty50', 'metals', 'cyclical'],
  },
  {
    s: 'POWERGRID', n: 'Power Grid Corporation of India Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Utilities', ind: 'Electric Utilities', cap: 302000 * CR, px: 324.70,
    vol: 0.24, drift: 0.14, beta: 0.88, dy: 3.42, pe: 19.4, emp: 8500,
    ceo: 'Ravindra Kumar Tyagi', est: 1989, hq: 'Gurugram, Haryana, India', web: 'powergrid.in',
    desc: 'India\'s central transmission utility, owning and operating the interstate transmission network and providing telecom and consultancy services.',
    peers: ['NTPC', 'TATAPOWER', 'ADANITRANS'], tags: ['nifty50', 'PSU', 'high-yield'],
  },
  {
    s: 'BAJAJ-AUTO', n: 'Bajaj Auto Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Consumer Discretionary', ind: 'Auto Manufacturers', cap: 268000 * CR, px: 9612.40,
    vol: 0.27, drift: 0.16, beta: 0.92, dy: 2.08, pe: 34.2, emp: 10000,
    ceo: 'Rajiv Bajaj', est: 1945, hq: 'Pune, Maharashtra, India', web: 'bajajauto.com',
    desc: 'Manufactures motorcycles, three-wheelers and quadricycles for domestic and export markets, and owns a stake in KTM AG.',
    peers: ['HEROMOTOCO', 'TVSMOTOR', 'EICHERMOT'], tags: ['nifty50', 'auto', 'exports'],
  },
  {
    s: 'ONGC', n: 'Oil and Natural Gas Corporation Limited', t: 'stock', ex: 'NSE', c: 'IN', cur: 'INR',
    sec: 'Energy', ind: 'Oil & Gas Exploration', cap: 342000 * CR, px: 272.35,
    vol: 0.30, drift: 0.10, beta: 1.28, dy: 4.52, pe: 8.4, emp: 26000,
    ceo: 'Arun Kumar Singh', est: 1956, hq: 'New Delhi, India', web: 'ongcindia.com',
    desc: 'India\'s largest crude oil and natural gas exploration and production company, with downstream exposure through HPCL and MRPL.',
    peers: ['RELIANCE', 'IOC', 'BPCL', 'GAIL'], tags: ['nifty50', 'PSU', 'high-yield', 'value'],
  },
];

/* -------------------------------------------------------------------------- */
/*                                   INDICES                                   */
/* -------------------------------------------------------------------------- */

const INDICES: Decl[] = [
  { s: 'SPX', n: 'S&P 500 Index', t: 'index', ex: 'CBOE', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 48.2 * T, px: 5648.40, vol: 0.15, drift: 0.10, beta: 1.0, dy: 1.31, pe: 27.4, desc: 'A capitalisation-weighted index of 500 leading US listed companies, the standard benchmark for US large-cap equity performance.', tags: ['benchmark', 'US'] },
  { s: 'NDX', n: 'Nasdaq 100 Index', t: 'index', ex: 'NASDAQ', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Large-Cap Growth', cap: 26.4 * T, px: 19842.15, vol: 0.20, drift: 0.14, beta: 1.18, dy: 0.68, pe: 33.1, desc: 'Tracks the 100 largest non-financial companies listed on Nasdaq, heavily weighted towards technology and communication services.', tags: ['benchmark', 'tech'] },
  { s: 'DJI', n: 'Dow Jones Industrial Average', t: 'index', ex: 'NYSE', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Large-Cap Value', cap: 14.8 * T, px: 41284.60, vol: 0.13, drift: 0.08, beta: 0.92, dy: 1.72, pe: 24.2, desc: 'A price-weighted index of 30 prominent US blue-chip companies, the oldest continuously published equity benchmark.', tags: ['benchmark', 'blue-chip'] },
  { s: 'RUT', n: 'Russell 2000 Index', t: 'index', ex: 'NYSE', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Small-Cap Blend', cap: 2.6 * T, px: 2184.90, vol: 0.22, drift: 0.07, beta: 1.22, dy: 1.42, pe: 19.8, desc: 'Measures the performance of approximately 2,000 US small-capitalisation companies.', tags: ['small-cap', 'US'] },
  { s: 'VIX', n: 'CBOE Volatility Index', t: 'index', ex: 'CBOE', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Volatility', cap: 0, px: 16.42, vol: 0.85, drift: -0.02, beta: -3.2, dy: 0, pe: null, desc: 'Measures 30-day implied volatility of S&P 500 index options — widely used as a market fear gauge.', tags: ['volatility', 'risk'] },
  { s: 'NIFTY', n: 'NIFTY 50 Index', t: 'index', ex: 'NSE', c: 'IN', cur: 'INR', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 21500000 * CR, px: 24868.75, vol: 0.14, drift: 0.13, beta: 1.0, dy: 1.24, pe: 22.8, desc: 'The flagship benchmark of the National Stock Exchange of India, comprising 50 large-cap companies across 13 sectors.', tags: ['benchmark', 'India'] },
  { s: 'SENSEX', n: 'BSE SENSEX', t: 'index', ex: 'BSE', c: 'IN', cur: 'INR', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 19800000 * CR, px: 81402.30, vol: 0.14, drift: 0.13, beta: 0.99, dy: 1.18, pe: 23.4, desc: 'A free-float market-weighted index of 30 well-established companies listed on the Bombay Stock Exchange.', tags: ['benchmark', 'India'] },
  { s: 'BANKNIFTY', n: 'NIFTY Bank Index', t: 'index', ex: 'NSE', c: 'IN', cur: 'INR', sec: 'Financials', ind: 'Banking', cap: 4200000 * CR, px: 51284.60, vol: 0.19, drift: 0.12, beta: 1.24, dy: 0.94, pe: 16.2, desc: 'Tracks the performance of the most liquid and large-capitalised Indian banking stocks.', tags: ['sector', 'India', 'banks'] },
  { s: 'FTSE', n: 'FTSE 100 Index', t: 'index', ex: 'LSE', c: 'GB', cur: 'GBP', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 2.1 * T, px: 8298.40, vol: 0.13, drift: 0.05, beta: 0.82, dy: 3.62, pe: 14.1, desc: 'The 100 largest companies by market capitalisation listed on the London Stock Exchange.', tags: ['benchmark', 'UK'] },
  { s: 'DAX', n: 'DAX 40 Index', t: 'index', ex: 'XETRA', c: 'DE', cur: 'EUR', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 1.7 * T, px: 18542.80, vol: 0.16, drift: 0.08, beta: 1.08, dy: 2.84, pe: 15.8, desc: 'A blue-chip index of the 40 largest German companies trading on the Frankfurt Stock Exchange.', tags: ['benchmark', 'Germany'] },
  { s: 'N225', n: 'Nikkei 225 Index', t: 'index', ex: 'TSE', c: 'JP', cur: 'JPY', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 4.4 * T, px: 38642.10, vol: 0.19, drift: 0.09, beta: 1.02, dy: 1.86, pe: 21.2, desc: 'A price-weighted index of 225 large, publicly-owned companies listed on the Tokyo Stock Exchange.', tags: ['benchmark', 'Japan'] },
  { s: 'HSI', n: 'Hang Seng Index', t: 'index', ex: 'HKEX', c: 'HK', cur: 'HKD', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 3.2 * T, px: 17642.50, vol: 0.24, drift: 0.02, beta: 1.14, dy: 4.02, pe: 9.8, desc: 'The principal benchmark for the Hong Kong stock market, tracking the largest listed companies including mainland China constituents.', tags: ['benchmark', 'HongKong'] },
  { s: 'CAC', n: 'CAC 40 Index', t: 'index', ex: 'EURONEXT', c: 'FR', cur: 'EUR', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 2.4 * T, px: 7482.30, vol: 0.15, drift: 0.06, beta: 1.04, dy: 3.14, pe: 14.6, desc: 'A benchmark of the 40 most significant companies on Euronext Paris.', tags: ['benchmark', 'France'] },
  { s: 'STOXX50', n: 'EURO STOXX 50 Index', t: 'index', ex: 'EUREX', c: 'EU', cur: 'EUR', sec: 'Broad Market', ind: 'Large-Cap Blend', cap: 3.8 * T, px: 4892.60, vol: 0.15, drift: 0.07, beta: 1.05, dy: 3.28, pe: 14.9, desc: 'A blue-chip index covering 50 of the largest and most liquid stocks across eurozone countries.', tags: ['benchmark', 'Europe'] },
];

/* -------------------------------------------------------------------------- */
/*                                    ETFs                                     */
/* -------------------------------------------------------------------------- */

const ETFS: Decl[] = [
  { s: 'SPY', n: 'SPDR S&P 500 ETF Trust', t: 'etf', ex: 'NYSEARCA', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Large Blend ETF', cap: 562 * B, px: 563.28, vol: 0.15, drift: 0.10, beta: 1.0, dy: 1.28, pe: 27.1, desc: 'The oldest and most heavily traded US exchange-traded fund, tracking the S&P 500 index.', tags: ['ETF', 'core'] },
  { s: 'QQQ', n: 'Invesco QQQ Trust Series 1', t: 'etf', ex: 'NASDAQ', c: 'US', cur: 'USD', sec: 'Technology', ind: 'Large Growth ETF', cap: 298 * B, px: 482.44, vol: 0.20, drift: 0.14, beta: 1.17, dy: 0.58, pe: 32.4, desc: 'Tracks the Nasdaq-100 index, offering concentrated exposure to large-cap US technology and growth companies.', tags: ['ETF', 'tech'] },
  { s: 'VTI', n: 'Vanguard Total Stock Market ETF', t: 'etf', ex: 'NYSEARCA', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Total Market ETF', cap: 428 * B, px: 278.92, vol: 0.15, drift: 0.10, beta: 1.02, dy: 1.32, pe: 25.8, desc: 'Provides exposure to the entire investable US equity market across large, mid, small and micro capitalisations.', tags: ['ETF', 'core'] },
  { s: 'IWM', n: 'iShares Russell 2000 ETF', t: 'etf', ex: 'NYSEARCA', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Small Blend ETF', cap: 62 * B, px: 216.84, vol: 0.22, drift: 0.07, beta: 1.21, dy: 1.28, pe: 19.4, desc: 'Tracks the Russell 2000 index of US small-capitalisation equities.', tags: ['ETF', 'small-cap'] },
  { s: 'GLD', n: 'SPDR Gold Shares', t: 'etf', ex: 'NYSEARCA', c: 'US', cur: 'USD', sec: 'Commodities', ind: 'Precious Metals ETF', cap: 68 * B, px: 232.14, vol: 0.14, drift: 0.09, beta: 0.12, dy: 0, pe: null, desc: 'Holds allocated gold bullion, offering investors exposure to the spot gold price without physical delivery.', tags: ['ETF', 'gold', 'hedge'] },
  { s: 'TLT', n: 'iShares 20+ Year Treasury Bond ETF', t: 'etf', ex: 'NASDAQ', c: 'US', cur: 'USD', sec: 'Fixed Income', ind: 'Long Government ETF', cap: 52 * B, px: 96.42, vol: 0.16, drift: 0.01, beta: -0.24, dy: 3.84, pe: null, desc: 'Holds US Treasury bonds with remaining maturities greater than twenty years — a core duration and deflation hedge.', tags: ['ETF', 'bonds', 'duration'] },
  { s: 'NIFTYBEES', n: 'Nippon India ETF Nifty 50 BeES', t: 'etf', ex: 'NSE', c: 'IN', cur: 'INR', sec: 'Broad Market', ind: 'Large Blend ETF', cap: 28000 * CR, px: 272.40, vol: 0.14, drift: 0.13, beta: 1.0, dy: 1.16, pe: 22.6, desc: 'India\'s first exchange-traded fund, tracking the NIFTY 50 total returns index.', tags: ['ETF', 'India'] },
  { s: 'EEM', n: 'iShares MSCI Emerging Markets ETF', t: 'etf', ex: 'NYSEARCA', c: 'US', cur: 'USD', sec: 'Broad Market', ind: 'Emerging Markets ETF', cap: 18 * B, px: 44.28, vol: 0.19, drift: 0.05, beta: 0.94, dy: 2.42, pe: 13.8, desc: 'Provides exposure to large and mid-capitalisation companies across emerging market economies.', tags: ['ETF', 'EM'] },
];

/* -------------------------------------------------------------------------- */
/*                                   CRYPTO                                    */
/* -------------------------------------------------------------------------- */

const CRYPTO: Decl[] = [
  { s: 'BTC', n: 'Bitcoin', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Store of Value', cap: 1.28 * T, px: 64842.50, vol: 0.55, drift: 0.32, beta: 2.1, dy: 0, pe: null, est: 2009, desc: 'The original decentralised digital currency, secured by proof-of-work and capped at 21 million units. Widely treated as a macro risk asset and digital store of value.', peers: ['ETH', 'SOL', 'BNB'], tags: ['layer-1', 'store-of-value'] },
  { s: 'ETH', n: 'Ethereum', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Smart Contract Platform', cap: 312 * B, px: 2584.20, vol: 0.62, drift: 0.28, beta: 2.4, dy: 3.2, pe: null, est: 2015, desc: 'A programmable blockchain supporting smart contracts and the largest decentralised finance and tokenisation ecosystem, secured by proof-of-stake.', peers: ['SOL', 'AVAX', 'BTC'], tags: ['layer-1', 'defi', 'staking'] },
  { s: 'SOL', n: 'Solana', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Smart Contract Platform', cap: 68 * B, px: 146.82, vol: 0.86, drift: 0.34, beta: 3.1, dy: 6.4, pe: null, est: 2020, desc: 'A high-throughput layer-1 blockchain using proof-of-history, popular for consumer applications, payments and decentralised exchanges.', peers: ['ETH', 'AVAX', 'SUI'], tags: ['layer-1', 'high-beta'] },
  { s: 'BNB', n: 'BNB', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Exchange Token', cap: 82 * B, px: 562.40, vol: 0.58, drift: 0.18, beta: 2.2, dy: 0, pe: null, est: 2017, desc: 'The native asset of the BNB Chain ecosystem, used for transaction fees, staking and access to exchange services.', peers: ['ETH', 'SOL'], tags: ['exchange', 'layer-1'] },
  { s: 'XRP', n: 'XRP', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Payments', cap: 32 * B, px: 0.5842, vol: 0.72, drift: 0.06, beta: 2.6, dy: 0, pe: null, est: 2012, desc: 'A digital asset designed for cross-border settlement on the XRP Ledger, used by payment providers for liquidity bridging.', peers: ['XLM', 'BTC'], tags: ['payments'] },
  { s: 'ADA', n: 'Cardano', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Smart Contract Platform', cap: 13 * B, px: 0.3624, vol: 0.74, drift: 0.02, beta: 2.5, dy: 2.8, pe: null, est: 2017, desc: 'A research-driven proof-of-stake blockchain emphasising formal verification and peer-reviewed protocol design.', peers: ['ETH', 'SOL', 'DOT'], tags: ['layer-1'] },
  { s: 'DOGE', n: 'Dogecoin', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Meme', cap: 15 * B, px: 0.1042, vol: 0.95, drift: 0.04, beta: 3.4, dy: 0, pe: null, est: 2013, desc: 'A proof-of-work cryptocurrency originally created as a joke, now a highly liquid retail-driven speculative asset.', peers: ['SHIB', 'BTC'], tags: ['meme', 'high-beta'] },
  { s: 'AVAX', n: 'Avalanche', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Smart Contract Platform', cap: 10 * B, px: 26.44, vol: 0.82, drift: 0.12, beta: 3.0, dy: 7.1, pe: null, est: 2020, desc: 'A layer-1 platform using subnets to allow application-specific blockchains with customisable validator sets.', peers: ['SOL', 'ETH', 'DOT'], tags: ['layer-1'] },
  { s: 'LINK', n: 'Chainlink', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Oracle Network', cap: 8 * B, px: 11.28, vol: 0.78, drift: 0.10, beta: 2.7, dy: 4.2, pe: null, est: 2017, desc: 'A decentralised oracle network supplying off-chain data and cross-chain messaging to smart contracts.', peers: ['ETH', 'BAND'], tags: ['infrastructure', 'oracle'] },
  { s: 'DOT', n: 'Polkadot', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Interoperability', cap: 6 * B, px: 4.28, vol: 0.76, drift: -0.04, beta: 2.6, dy: 11.2, pe: null, est: 2020, desc: 'A multi-chain protocol enabling interoperable parachains to share security and exchange messages.', peers: ['ATOM', 'AVAX'], tags: ['interoperability'] },
  { s: 'MATIC', n: 'Polygon', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Layer 2 Scaling', cap: 4.2 * B, px: 0.4128, vol: 0.80, drift: -0.06, beta: 2.8, dy: 4.8, pe: null, est: 2019, desc: 'A suite of Ethereum scaling solutions including zk-rollups and sidechains, used widely for enterprise blockchain deployments.', peers: ['ARB', 'OP', 'ETH'], tags: ['layer-2'] },
  { s: 'LTC', n: 'Litecoin', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Payments', cap: 5 * B, px: 66.42, vol: 0.64, drift: 0.02, beta: 2.2, dy: 0, pe: null, est: 2011, desc: 'An early Bitcoin fork optimised for faster block times and lower transaction fees.', peers: ['BTC', 'BCH'], tags: ['payments'] },
  { s: 'UNI', n: 'Uniswap', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Decentralised Exchange', cap: 4.4 * B, px: 7.34, vol: 0.84, drift: 0.05, beta: 2.9, dy: 0, pe: null, est: 2018, desc: 'The governance token of the largest decentralised automated market maker on Ethereum and its layer-2 networks.', peers: ['AAVE', 'ETH'], tags: ['defi'] },
  { s: 'AAVE', n: 'Aave', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Lending Protocol', cap: 2.2 * B, px: 148.62, vol: 0.86, drift: 0.14, beta: 3.0, dy: 0, pe: null, est: 2017, desc: 'A decentralised liquidity protocol for over-collateralised lending and borrowing across multiple blockchains.', peers: ['UNI', 'COMP'], tags: ['defi'] },
  { s: 'ATOM', n: 'Cosmos', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Interoperability', cap: 1.8 * B, px: 4.62, vol: 0.78, drift: -0.08, beta: 2.7, dy: 14.2, pe: null, est: 2019, desc: 'An ecosystem of application-specific blockchains connected through the Inter-Blockchain Communication protocol.', peers: ['DOT', 'AVAX'], tags: ['interoperability', 'staking'] },
  { s: 'SHIB', n: 'Shiba Inu', t: 'crypto', ex: 'CRYPTO', c: 'GLOBAL', cur: 'USD', sec: 'Digital Assets', ind: 'Meme', cap: 8.4 * B, px: 0.00001428, vol: 1.05, drift: -0.02, beta: 3.6, dy: 0, pe: null, est: 2020, desc: 'An Ethereum-based meme token with a large retail community and an associated layer-2 network.', peers: ['DOGE'], tags: ['meme', 'high-beta'] },
];

/* -------------------------------------------------------------------------- */
/*                                    FOREX                                    */
/* -------------------------------------------------------------------------- */

const FOREX: Decl[] = [
  { s: 'EURUSD', n: 'Euro / US Dollar', t: 'forex', ex: 'FX', c: 'EU', cur: 'USD', sec: 'Currencies', ind: 'Major Pair', cap: 0, px: 1.0842, vol: 0.08, drift: 0.005, beta: 0.2, dy: 0, pe: null, desc: 'The most heavily traded currency pair globally, representing the euro quoted against the US dollar.', tags: ['major'] },
  { s: 'GBPUSD', n: 'British Pound / US Dollar', t: 'forex', ex: 'FX', c: 'GB', cur: 'USD', sec: 'Currencies', ind: 'Major Pair', cap: 0, px: 1.2824, vol: 0.09, drift: 0.008, beta: 0.3, dy: 0, pe: null, desc: 'Sterling quoted against the US dollar, historically known as "cable" after the transatlantic telegraph.', tags: ['major'] },
  { s: 'USDJPY', n: 'US Dollar / Japanese Yen', t: 'forex', ex: 'FX', c: 'JP', cur: 'JPY', sec: 'Currencies', ind: 'Major Pair', cap: 0, px: 146.82, vol: 0.10, drift: 0.02, beta: -0.4, dy: 0, pe: null, desc: 'A key carry-trade and risk-sentiment pair, highly sensitive to US–Japan interest rate differentials.', tags: ['major', 'carry'] },
  { s: 'USDINR', n: 'US Dollar / Indian Rupee', t: 'forex', ex: 'FX', c: 'IN', cur: 'INR', sec: 'Currencies', ind: 'Emerging Pair', cap: 0, px: 83.92, vol: 0.05, drift: 0.028, beta: 0.1, dy: 0, pe: null, desc: 'The US dollar quoted against the Indian rupee, closely managed by Reserve Bank of India intervention.', tags: ['emerging', 'India'] },
  { s: 'USDCHF', n: 'US Dollar / Swiss Franc', t: 'forex', ex: 'FX', c: 'EU', cur: 'CHF', sec: 'Currencies', ind: 'Major Pair', cap: 0, px: 0.8524, vol: 0.08, drift: -0.01, beta: -0.3, dy: 0, pe: null, desc: 'A traditional safe-haven pair; the franc typically appreciates during risk-off episodes.', tags: ['major', 'haven'] },
  { s: 'AUDUSD', n: 'Australian Dollar / US Dollar', t: 'forex', ex: 'FX', c: 'AU', cur: 'USD', sec: 'Currencies', ind: 'Commodity Pair', cap: 0, px: 0.6742, vol: 0.10, drift: -0.005, beta: 0.5, dy: 0, pe: null, desc: 'A commodity-linked currency pair sensitive to Chinese demand and industrial metals prices.', tags: ['commodity-fx'] },
  { s: 'USDCAD', n: 'US Dollar / Canadian Dollar', t: 'forex', ex: 'FX', c: 'CA', cur: 'CAD', sec: 'Currencies', ind: 'Commodity Pair', cap: 0, px: 1.3584, vol: 0.07, drift: 0.006, beta: -0.2, dy: 0, pe: null, desc: 'The "loonie" pair, closely correlated with crude oil prices given Canada\'s energy export base.', tags: ['commodity-fx'] },
  { s: 'NZDUSD', n: 'New Zealand Dollar / US Dollar', t: 'forex', ex: 'FX', c: 'AU', cur: 'USD', sec: 'Currencies', ind: 'Commodity Pair', cap: 0, px: 0.6182, vol: 0.10, drift: -0.008, beta: 0.5, dy: 0, pe: null, desc: 'The "kiwi", a risk-sensitive commodity currency driven by dairy exports and rate differentials.', tags: ['commodity-fx'] },
  { s: 'EURGBP', n: 'Euro / British Pound', t: 'forex', ex: 'FX', c: 'EU', cur: 'GBP', sec: 'Currencies', ind: 'Cross Pair', cap: 0, px: 0.8452, vol: 0.06, drift: -0.004, beta: 0.1, dy: 0, pe: null, desc: 'A European cross reflecting relative monetary policy between the ECB and the Bank of England.', tags: ['cross'] },
  { s: 'EURJPY', n: 'Euro / Japanese Yen', t: 'forex', ex: 'FX', c: 'EU', cur: 'JPY', sec: 'Currencies', ind: 'Cross Pair', cap: 0, px: 159.18, vol: 0.11, drift: 0.024, beta: 0.4, dy: 0, pe: null, desc: 'A high-beta risk barometer cross, often used to express global growth and carry views.', tags: ['cross', 'carry'] },
  { s: 'USDCNY', n: 'US Dollar / Chinese Yuan', t: 'forex', ex: 'FX', c: 'CN', cur: 'CNY', sec: 'Currencies', ind: 'Emerging Pair', cap: 0, px: 7.1428, vol: 0.04, drift: 0.012, beta: 0.2, dy: 0, pe: null, desc: 'The onshore yuan fix, managed within a daily band by the People\'s Bank of China.', tags: ['emerging'] },
  { s: 'DXY', n: 'US Dollar Index', t: 'forex', ex: 'ICE', c: 'US', cur: 'USD', sec: 'Currencies', ind: 'Index', cap: 0, px: 101.42, vol: 0.07, drift: 0.004, beta: -0.6, dy: 0, pe: null, desc: 'Measures the US dollar against a trade-weighted basket of six major currencies.', tags: ['index', 'macro'] },
];

/* -------------------------------------------------------------------------- */
/*                                 COMMODITIES                                 */
/* -------------------------------------------------------------------------- */

const COMMODITIES: Decl[] = [
  { s: 'XAUUSD', n: 'Gold Spot', t: 'commodity', ex: 'COMEX', c: 'GLOBAL', cur: 'USD', sec: 'Commodities', ind: 'Precious Metals', cap: 0, px: 2482.60, vol: 0.14, drift: 0.10, beta: 0.11, dy: 0, pe: null, desc: 'Spot gold priced per troy ounce — the pre-eminent monetary metal and inflation hedge, driven by real rates and central bank demand.', tags: ['metals', 'haven'] },
  { s: 'XAGUSD', n: 'Silver Spot', t: 'commodity', ex: 'COMEX', c: 'GLOBAL', cur: 'USD', sec: 'Commodities', ind: 'Precious Metals', cap: 0, px: 28.42, vol: 0.26, drift: 0.09, beta: 0.62, dy: 0, pe: null, desc: 'Spot silver per troy ounce — both a monetary metal and an industrial input for solar photovoltaics and electronics.', tags: ['metals', 'industrial'] },
  { s: 'WTI', n: 'Crude Oil WTI', t: 'commodity', ex: 'NYMEX', c: 'US', cur: 'USD', sec: 'Commodities', ind: 'Energy', cap: 0, px: 74.28, vol: 0.34, drift: 0.02, beta: 0.88, dy: 0, pe: null, desc: 'West Texas Intermediate light sweet crude, the US benchmark grade delivered at Cushing, Oklahoma.', tags: ['energy', 'cyclical'] },
  { s: 'BRENT', n: 'Crude Oil Brent', t: 'commodity', ex: 'ICE', c: 'GB', cur: 'USD', sec: 'Commodities', ind: 'Energy', cap: 0, px: 78.42, vol: 0.32, drift: 0.02, beta: 0.86, dy: 0, pe: null, desc: 'The international waterborne crude benchmark, pricing roughly two-thirds of globally traded oil.', tags: ['energy', 'global'] },
  { s: 'NATGAS', n: 'Natural Gas Henry Hub', t: 'commodity', ex: 'NYMEX', c: 'US', cur: 'USD', sec: 'Commodities', ind: 'Energy', cap: 0, px: 2.164, vol: 0.62, drift: -0.04, beta: 0.54, dy: 0, pe: null, desc: 'US natural gas futures priced per MMBtu at Henry Hub, highly sensitive to weather and LNG export capacity.', tags: ['energy', 'volatile'] },
  { s: 'COPPER', n: 'Copper', t: 'commodity', ex: 'COMEX', c: 'GLOBAL', cur: 'USD', sec: 'Commodities', ind: 'Industrial Metals', cap: 0, px: 4.128, vol: 0.24, drift: 0.07, beta: 1.06, dy: 0, pe: null, desc: 'High-grade copper per pound — "Doctor Copper", a leading indicator of global industrial activity and electrification demand.', tags: ['metals', 'cyclical', 'electrification'] },
  { s: 'PLATINUM', n: 'Platinum', t: 'commodity', ex: 'NYMEX', c: 'GLOBAL', cur: 'USD', sec: 'Commodities', ind: 'Precious Metals', cap: 0, px: 942.60, vol: 0.24, drift: 0.03, beta: 0.72, dy: 0, pe: null, desc: 'Spot platinum per troy ounce, used in autocatalysts, jewellery and hydrogen electrolysers.', tags: ['metals', 'industrial'] },
  { s: 'ALUMINIUM', n: 'Aluminium', t: 'commodity', ex: 'LME', c: 'GLOBAL', cur: 'USD', sec: 'Commodities', ind: 'Industrial Metals', cap: 0, px: 2384.50, vol: 0.22, drift: 0.04, beta: 0.94, dy: 0, pe: null, desc: 'LME primary aluminium per tonne, an energy-intensive metal central to transport lightweighting and packaging.', tags: ['metals', 'cyclical'] },
  { s: 'WHEAT', n: 'Wheat', t: 'commodity', ex: 'CBOT', c: 'US', cur: 'USD', sec: 'Commodities', ind: 'Agriculture', cap: 0, px: 542.25, vol: 0.28, drift: -0.02, beta: 0.32, dy: 0, pe: null, desc: 'Chicago soft red winter wheat futures per bushel, sensitive to Black Sea supply and global weather patterns.', tags: ['agri', 'food'] },
  { s: 'CORN', n: 'Corn', t: 'commodity', ex: 'CBOT', c: 'US', cur: 'USD', sec: 'Commodities', ind: 'Agriculture', cap: 0, px: 402.75, vol: 0.25, drift: -0.03, beta: 0.28, dy: 0, pe: null, desc: 'Chicago corn futures per bushel — the largest US crop by acreage, linked to ethanol and livestock feed demand.', tags: ['agri', 'food'] },
  { s: 'SOYBEAN', n: 'Soybeans', t: 'commodity', ex: 'CBOT', c: 'US', cur: 'USD', sec: 'Commodities', ind: 'Agriculture', cap: 0, px: 1042.50, vol: 0.24, drift: -0.02, beta: 0.34, dy: 0, pe: null, desc: 'Chicago soybean futures per bushel, driven by Chinese crush demand and South American harvests.', tags: ['agri', 'food'] },
  { s: 'COFFEE', n: 'Coffee Arabica', t: 'commodity', ex: 'ICE', c: 'GLOBAL', cur: 'USD', sec: 'Commodities', ind: 'Agriculture', cap: 0, px: 242.80, vol: 0.38, drift: 0.11, beta: 0.24, dy: 0, pe: null, desc: 'Arabica coffee futures in cents per pound, exposed to Brazilian and Vietnamese weather risk.', tags: ['agri', 'softs'] },
];

/* -------------------------------------------------------------------------- */
/*                                    BONDS                                    */
/* -------------------------------------------------------------------------- */

const BONDS: Decl[] = [
  { s: 'US2Y', n: 'US 2-Year Treasury Note', t: 'bond', ex: 'GOVT', c: 'US', cur: 'USD', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 3.882, vol: 0.16, drift: -0.04, beta: 0.1, dy: 3.88, pe: null, desc: 'The 2-year US Treasury yield, the market\'s cleanest read on the expected path of Federal Reserve policy.', tags: ['sovereign', 'front-end'] },
  { s: 'US10Y', n: 'US 10-Year Treasury Note', t: 'bond', ex: 'GOVT', c: 'US', cur: 'USD', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 3.924, vol: 0.14, drift: -0.02, beta: 0.1, dy: 3.92, pe: null, desc: 'The global risk-free benchmark yield, anchoring discount rates for equities, credit and mortgages worldwide.', tags: ['sovereign', 'benchmark'] },
  { s: 'US30Y', n: 'US 30-Year Treasury Bond', t: 'bond', ex: 'GOVT', c: 'US', cur: 'USD', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 4.212, vol: 0.13, drift: -0.01, beta: 0.1, dy: 4.21, pe: null, desc: 'The long bond yield, most sensitive to term premium, fiscal supply and long-run inflation expectations.', tags: ['sovereign', 'long-end'] },
  { s: 'IN10Y', n: 'India 10-Year Government Bond', t: 'bond', ex: 'GOVT', c: 'IN', cur: 'INR', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 6.862, vol: 0.10, drift: -0.02, beta: 0.1, dy: 6.86, pe: null, desc: 'The benchmark Indian government security yield, influenced by RBI policy, inflation and index-inclusion flows.', tags: ['sovereign', 'India'] },
  { s: 'DE10Y', n: 'Germany 10-Year Bund', t: 'bond', ex: 'GOVT', c: 'DE', cur: 'EUR', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 2.284, vol: 0.15, drift: -0.03, beta: 0.1, dy: 2.28, pe: null, desc: 'The eurozone risk-free benchmark, used as the reference for European sovereign spread analysis.', tags: ['sovereign', 'Europe'] },
  { s: 'GB10Y', n: 'UK 10-Year Gilt', t: 'bond', ex: 'GOVT', c: 'GB', cur: 'GBP', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 3.942, vol: 0.16, drift: -0.02, beta: 0.1, dy: 3.94, pe: null, desc: 'The 10-year UK gilt yield, sensitive to Bank of England policy and fiscal issuance.', tags: ['sovereign', 'UK'] },
  { s: 'JP10Y', n: 'Japan 10-Year JGB', t: 'bond', ex: 'GOVT', c: 'JP', cur: 'JPY', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 0.892, vol: 0.20, drift: 0.08, beta: 0.1, dy: 0.89, pe: null, desc: 'The 10-year Japanese government bond yield, historically suppressed by yield curve control policy.', tags: ['sovereign', 'Japan'] },
  { s: 'US5Y', n: 'US 5-Year Treasury Note', t: 'bond', ex: 'GOVT', c: 'US', cur: 'USD', sec: 'Fixed Income', ind: 'Sovereign', cap: 0, px: 3.746, vol: 0.15, drift: -0.03, beta: 0.1, dy: 3.75, pe: null, desc: 'The 5-year point of the US Treasury curve, the belly most sensitive to the medium-term policy path.', tags: ['sovereign', 'belly'] },
];

/* -------------------------------------------------------------------------- */
/*                                  Expansion                                  */
/* -------------------------------------------------------------------------- */

const ALL_DECLS: Decl[] = [
  ...US_STOCKS,
  ...IN_STOCKS,
  ...INDICES,
  ...ETFS,
  ...CRYPTO,
  ...FOREX,
  ...COMMODITIES,
  ...BONDS,
];

function expand(d: Decl): AssetProfile {
  const rng = rngFor('profile', d.s);
  const eps = d.pe && d.pe > 0 ? Number((d.px / d.pe).toFixed(2)) : null;
  const sharesOutstanding = d.cap > 0 ? Math.round(d.cap / d.px) : 0;
  return {
    symbol: d.s,
    name: d.n,
    type: d.t,
    exchange: d.ex,
    country: d.c,
    currency: d.cur,
    sector: d.sec,
    industry: d.ind,
    marketCap: d.cap,
    basePrice: d.px,
    volatility: d.vol,
    drift: d.drift,
    beta: d.beta,
    dividendYield: d.dy,
    peRatio: d.pe,
    eps,
    sharesOutstanding,
    employees: d.emp ?? null,
    ceo: d.ceo ?? null,
    founded: d.est ?? null,
    headquarters: d.hq ?? null,
    website: d.web ?? null,
    description: d.desc,
    peers: d.peers ?? [],
    tags: d.tags ?? [],
    // touch rng so future extensions have a stable stream per symbol
    ...(rng.float() < -1 ? {} : {}),
  };
}

/** Every instrument in the universe, expanded. */
export const ASSETS: AssetProfile[] = ALL_DECLS.map(expand);

const BY_SYMBOL = new Map<string, AssetProfile>(ASSETS.map((a) => [a.symbol, a]));

export function getAsset(symbol: string): AssetProfile | undefined {
  return BY_SYMBOL.get(symbol.toUpperCase());
}

export function requireAsset(symbol: string): AssetProfile {
  const asset = getAsset(symbol);
  if (!asset) throw new Error(`Unknown symbol: ${symbol}`);
  return asset;
}

export function getAssetsByType(type: AssetType): AssetProfile[] {
  return ASSETS.filter((a) => a.type === type);
}

export function getAssetsByCountry(country: CountryCode): AssetProfile[] {
  return ASSETS.filter((a) => a.country === country);
}

export function getAssetsBySector(sector: Sector): AssetProfile[] {
  return ASSETS.filter((a) => a.sector === sector);
}

export const SYMBOLS: string[] = ASSETS.map((a) => a.symbol);

export const EQUITY_SYMBOLS: string[] = ASSETS.filter(
  (a) => a.type === 'stock' || a.type === 'etf',
).map((a) => a.symbol);

export const EXCHANGES: string[] = Array.from(new Set(ASSETS.map((a) => a.exchange))).sort();

export const SECTORS: Sector[] = Array.from(new Set(ASSETS.map((a) => a.sector))).sort() as Sector[];

export const INDUSTRIES: string[] = Array.from(new Set(ASSETS.map((a) => a.industry))).sort();

export const COUNTRIES: CountryCode[] = Array.from(new Set(ASSETS.map((a) => a.country))) as CountryCode[];

/** Headline index list used by the dashboard and ticker. */
export const HEADLINE_INDICES = ['SPX', 'NDX', 'DJI', 'NIFTY', 'SENSEX', 'BANKNIFTY', 'FTSE', 'DAX', 'N225', 'HSI'];

/** The default ticker tape composition. */
export const TICKER_SYMBOLS = [
  'SPX', 'NDX', 'DJI', 'NIFTY', 'SENSEX', 'AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN',
  'TSLA', 'META', 'RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'BTC', 'ETH', 'SOL',
  'XAUUSD', 'WTI', 'EURUSD', 'USDINR', 'US10Y',
];

/** Country → flag emoji, used across search, tables and the calendar. */
export const COUNTRY_FLAGS: Record<CountryCode, string> = {
  US: '🇺🇸',
  IN: '🇮🇳',
  GB: '🇬🇧',
  JP: '🇯🇵',
  DE: '🇩🇪',
  FR: '🇫🇷',
  HK: '🇭🇰',
  CN: '🇨🇳',
  EU: '🇪🇺',
  BR: '🇧🇷',
  AU: '🇦🇺',
  CA: '🇨🇦',
  KR: '🇰🇷',
  GLOBAL: '🌐',
};

export const COUNTRY_NAMES: Record<CountryCode, string> = {
  US: 'United States',
  IN: 'India',
  GB: 'United Kingdom',
  JP: 'Japan',
  DE: 'Germany',
  FR: 'France',
  HK: 'Hong Kong',
  CN: 'China',
  EU: 'Euro Area',
  BR: 'Brazil',
  AU: 'Australia',
  CA: 'Canada',
  KR: 'South Korea',
  GLOBAL: 'Global',
};

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  HKD: 'HK$',
  CNY: 'CN¥',
  CHF: 'CHF ',
  CAD: 'C$',
  AUD: 'A$',
};
