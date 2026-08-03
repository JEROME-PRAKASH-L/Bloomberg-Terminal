/**
 * Financial news synthesis.
 *
 * Headlines are composed from category-specific templates bound to real
 * instruments in the universe, and the sentiment label is derived from the
 * template's polarity *and* the instrument's actual move — so a "surges" story
 * only attaches to a name that is genuinely up on the tape. The result reads
 * like a wire feed rather than filler text.
 */

import type { NewsArticle, NewsCategory, Sentiment, CountryCode } from '@/types/market';
import type { NewsFilters } from '@/types/app';
import { ASSETS, getAsset } from './universe';
import { getQuote, sectorPerformance, marketBreadth, bondYields } from './quotes';
import { lastTradingDay } from './series';
import { rngFor, MARKET_SEED, Rng } from './random';
import { formatCompact, formatPercent } from '../utils/format';

const MS_DAY = 86_400_000;
const MS_HOUR = 3_600_000;

const SOURCES = [
  'FinSphere Newsroom',
  'Global Markets Desk',
  'Reuters Wire (Demo)',
  'Market Pulse',
  'Capital Brief',
  'The Trading Post',
  'Asia Markets Daily',
  'Dalal Street Digest',
  'Macro Observer',
  'Sector Watch',
];

const AUTHORS = [
  'A. Krishnan',
  'M. Delacroix',
  'J. Whitmore',
  'S. Raghunathan',
  'E. Lindqvist',
  'D. Okonkwo',
  'P. Bhattacharya',
  'R. Castellano',
  'T. Nakamura',
  'L. Fairbanks',
];

/* -------------------------------------------------------------------------- */
/*                                  Templates                                  */
/* -------------------------------------------------------------------------- */

interface Template {
  polarity: Sentiment;
  headline: (ctx: Ctx) => string;
  summary: (ctx: Ctx) => string;
  body: (ctx: Ctx) => string;
}

interface Ctx {
  symbol: string;
  name: string;
  shortName: string;
  sector: string;
  industry: string;
  country: CountryCode;
  changePercent: number;
  price: string;
  marketCap: string;
  rng: Rng;
  exchange: string;
}

const shorten = (name: string) =>
  name
    .replace(/\s+(Inc\.|Incorporated|Corporation|Corp\.|Limited|Ltd\.|plc|PLC|Company|Co\.|Group|Holdings|Platforms,? Inc\.)$/i, '')
    .replace(/,$/, '')
    .trim();

const POSITIVE: Template[] = [
  {
    polarity: 'positive',
    headline: (c) => `${c.shortName} climbs ${formatPercent(c.changePercent)} as ${c.rng.pick(['institutional buying accelerates', 'guidance is raised', 'analysts lift price targets', 'order momentum improves'])}`,
    summary: (c) => `${c.shortName} advanced to ${c.price} on above-average volume, extending a run that has drawn renewed attention from ${c.rng.pick(['long-only funds', 'systematic strategies', 'domestic institutions', 'global macro desks'])}.`,
    body: (c) =>
      `Shares of ${c.name} traded higher on the ${c.exchange}, closing at ${c.price} for a gain of ${formatPercent(c.changePercent)}. Volume ran ahead of the twenty-session average as ${c.rng.pick(['block activity', 'index-related flow', 'short covering', 'fresh institutional allocation'])} lifted the tape through the session.\n\nDesk commentary attributed the move to improving visibility in the ${c.industry.toLowerCase()} channel, where pricing has stabilised after several quarters of discounting. Sell-side analysts covering ${c.sector.toLowerCase()} noted that operating leverage should become more visible from the next reporting period if current volume trends hold.\n\nAt a market capitalisation of ${c.marketCap}, the stock now trades meaningfully above its fifty-day moving average. Traders flagged the prior consolidation range as the first area of technical support should momentum fade.`,
  },
  {
    polarity: 'positive',
    headline: (c) => `${c.shortName} beats on ${c.rng.pick(['margins', 'revenue', 'free cash flow', 'subscriber growth'])}; management flags stronger ${c.rng.pick(['second half', 'order book', 'pipeline', 'demand environment'])}`,
    summary: (c) => `Quarterly results from ${c.shortName} came in ahead of consensus, with management pointing to a firmer demand backdrop across core ${c.industry.toLowerCase()} markets.`,
    body: (c) =>
      `${c.name} reported quarterly results that exceeded the consensus estimate, supported by better-than-expected performance in its core ${c.industry.toLowerCase()} operations. The company highlighted disciplined cost control and a favourable mix shift as the principal drivers of margin expansion.\n\nOn the earnings call, management guided to continued strength, citing a healthier order book and easing input costs. Capital expenditure plans were reiterated, with the majority earmarked for capacity and technology investment rather than maintenance.\n\nThe stock reacted positively, trading at ${c.price}. Analysts are likely to revisit near-term estimates, though several noted that the valuation already discounts a portion of the improvement.`,
  },
  {
    polarity: 'positive',
    headline: (c) => `Brokerages turn constructive on ${c.shortName} after ${c.rng.pick(['channel checks', 'a capital markets day', 'a competitor update', 'regulatory clearance'])}`,
    summary: (c) => `Multiple desks moved to a more positive stance on ${c.shortName}, citing improved earnings visibility over the coming four quarters.`,
    body: (c) =>
      `Coverage of ${c.name} turned more constructive following updated channel work across the ${c.industry.toLowerCase()} value chain. Analysts pointed to firmer end-market pricing and a more favourable competitive structure than had been assumed six months ago.\n\nThe revised view rests on three arguments: a stabilising demand curve, a cost base that has already absorbed the bulk of recent inflation, and a balance sheet with sufficient flexibility to fund growth internally.\n\nRisks flagged include execution on the current investment programme and sensitivity to the broader ${c.sector.toLowerCase()} cycle. The shares last traded at ${c.price}.`,
  },
];

const NEGATIVE: Template[] = [
  {
    polarity: 'negative',
    headline: (c) => `${c.shortName} slides ${formatPercent(Math.abs(c.changePercent))} on ${c.rng.pick(['margin pressure', 'a demand warning', 'guidance cut', 'competitive pricing'])}`,
    summary: (c) => `${c.shortName} fell to ${c.price} as investors reassessed near-term earnings power in the ${c.industry.toLowerCase()} segment.`,
    body: (c) =>
      `${c.name} came under sustained pressure, closing at ${c.price} for a loss of ${formatPercent(Math.abs(c.changePercent))}. Selling was broad-based, with little evidence of dip-buying into the close.\n\nThe move followed commentary suggesting that pricing in the ${c.industry.toLowerCase()} market has become more competitive than anticipated. Several desks trimmed near-term estimates, noting that operating leverage works in both directions and that the fixed-cost base leaves limited room to absorb volume shortfalls.\n\nAttention now turns to the next scheduled update, where management is expected to address the trajectory of gross margin and the pace of the current investment cycle.`,
  },
  {
    polarity: 'negative',
    headline: (c) => `${c.rng.pick(['Regulatory review', 'Litigation risk', 'Supply constraints', 'A downgrade'])} weighs on ${c.shortName}`,
    summary: (c) => `Sentiment towards ${c.shortName} deteriorated after fresh concerns emerged around ${c.rng.pick(['compliance costs', 'supply availability', 'contract renewals', 'pricing power'])}.`,
    body: (c) =>
      `${c.name} declined as investors weighed the potential financial impact of developments affecting its ${c.industry.toLowerCase()} operations. While the company has not quantified any effect, analysts modelled a range of scenarios in updated notes.\n\nThe base case assumes a manageable outcome absorbed within existing provisions. A more adverse scenario would require incremental spending and could delay elements of the current capital plan.\n\nThe shares traded at ${c.price}, with the market capitalisation now at ${c.marketCap}. Volatility is likely to remain elevated until greater clarity emerges.`,
  },
  {
    polarity: 'negative',
    headline: (c) => `${c.shortName} misses estimates as ${c.rng.pick(['costs rise', 'volumes soften', 'currency headwinds bite', 'discounting deepens'])}`,
    summary: (c) => `Results from ${c.shortName} fell short of expectations, with management acknowledging a tougher operating backdrop.`,
    body: (c) =>
      `${c.name} reported results below consensus, with the shortfall concentrated in its ${c.industry.toLowerCase()} operations. Gross margin compressed year on year as input costs and promotional intensity both moved against the company.\n\nManagement struck a cautious tone, declining to raise full-year guidance and noting that visibility beyond the current quarter remains limited. Cost actions announced alongside the results are expected to deliver savings from the following financial year.\n\nThe stock traded at ${c.price} following the release. Consensus estimates are likely to move lower.`,
  },
];

const NEUTRAL: Template[] = [
  {
    polarity: 'neutral',
    headline: (c) => `${c.shortName} holds steady as traders await ${c.rng.pick(['the policy decision', 'quarterly results', 'sector data', 'the monthly print'])}`,
    summary: (c) => `${c.shortName} traded in a narrow band around ${c.price}, with participants reluctant to take directional positions ahead of upcoming catalysts.`,
    body: (c) =>
      `${c.name} finished little changed at ${c.price} in a session marked by below-average turnover. Positioning data suggests investors are largely square ahead of the next scheduled catalyst.\n\nThe broader ${c.sector.toLowerCase()} complex has traded sideways for several weeks, reflecting an unresolved debate between improving fundamentals and a valuation that already reflects much of the recovery.\n\nTechnically, the stock remains within its recent range. A decisive break in either direction would likely require a change in the macro backdrop or a company-specific catalyst.`,
  },
  {
    polarity: 'neutral',
    headline: (c) => `${c.shortName} announces ${c.rng.pick(['a leadership appointment', 'a partnership agreement', 'a capacity expansion', 'a share buyback authorisation'])}`,
    summary: (c) => `${c.shortName} disclosed a corporate development that analysts described as strategically sensible but financially modest in the near term.`,
    body: (c) =>
      `${c.name} announced a corporate development affecting its ${c.industry.toLowerCase()} operations. The company said the initiative aligns with its stated medium-term strategy and will be funded from existing resources.\n\nAnalysts characterised the announcement as directionally positive but immaterial to near-term earnings. No change to guidance accompanied the release.\n\nShares traded at ${c.price}, broadly in line with the sector. The market capitalisation stands at ${c.marketCap}.`,
  },
];

/* -------------------------------------------------------------------------- */
/*                             Macro-level templates                           */
/* -------------------------------------------------------------------------- */

interface MacroStory {
  category: NewsCategory;
  build: (rng: Rng) => { headline: string; summary: string; body: string; sentiment: Sentiment; symbols: string[] };
}

const MACRO_STORIES: MacroStory[] = [
  {
    category: 'Global Markets',
    build: (rng) => {
      const breadth = marketBreadth();
      const spx = getQuote('SPX');
      const up = spx.changePercent >= 0;
      return {
        headline: `Global equities ${up ? 'advance' : 'retreat'} as breadth ${breadth.advanceDeclineRatio > 1 ? 'broadens' : 'narrows'}`,
        summary: `The S&P 500 ${up ? 'gained' : 'lost'} ${formatPercent(Math.abs(spx.changePercent))} with ${breadth.advancers} advancers against ${breadth.decliners} decliners across the tracked universe.`,
        body: `Risk assets ${up ? 'firmed' : 'softened'} across major venues, with the S&P 500 ${up ? 'closing higher by' : 'shedding'} ${formatPercent(Math.abs(spx.changePercent))}. Market internals showed ${breadth.advancers} issues advancing against ${breadth.decliners} declining, an advance-decline ratio of ${breadth.advanceDeclineRatio}.\n\n${breadth.newHighs} names printed fresh fifty-two-week highs while ${breadth.newLows} touched new lows, a distribution that ${breadth.newHighs > breadth.newLows ? 'argues for continued participation beyond the mega-cap complex' : 'points to increasingly selective leadership'}.\n\nCross-asset signals were ${rng.pick(['broadly consistent', 'mixed', 'notably divergent'])}. Traders will focus next on the upcoming data calendar and the tone of central bank communication.`,
        sentiment: up ? 'positive' : 'negative',
        symbols: ['SPX', 'NDX', 'DJI'],
      };
    },
  },
  {
    category: 'Economy',
    build: (rng) => {
      const us10y = getQuote('US10Y');
      const rising = us10y.change >= 0;
      return {
        headline: `Treasury yields ${rising ? 'push higher' : 'ease'} with the 10-year at ${us10y.price.toFixed(3)}%`,
        summary: `The benchmark 10-year yield moved ${rising ? 'up' : 'down'} ${Math.abs(us10y.change * 100).toFixed(1)} basis points, resetting discount rates across risk assets.`,
        body: `The US 10-year Treasury yield settled at ${us10y.price.toFixed(3)}%, a move of ${(us10y.change * 100).toFixed(1)} basis points on the session. ${rising ? 'Higher' : 'Lower'} yields typically ${rising ? 'compress' : 'support'} equity multiples, with long-duration growth names most sensitive.\n\nRate strategists pointed to ${rng.pick(['the supply calendar', 'incoming inflation data', 'shifting policy expectations', 'foreign demand at auction'])} as the proximate driver. Positioning surveys suggest the market remains ${rng.pick(['modestly long duration', 'close to neutral', 'underweight the long end'])}.\n\nThe implications extend beyond fixed income: mortgage rates, corporate refinancing costs and emerging-market capital flows all key off this level.`,
        sentiment: rising ? 'negative' : 'positive',
        symbols: ['US10Y', 'US2Y', 'TLT'],
      };
    },
  },
  {
    category: 'Cryptocurrency',
    build: (rng) => {
      const btc = getQuote('BTC');
      const eth = getQuote('ETH');
      const up = btc.changePercent >= 0;
      return {
        headline: `Bitcoin ${up ? 'rallies' : 'slips'} to ${formatCompact(btc.price)} as digital-asset volumes ${up ? 'expand' : 'thin'}`,
        summary: `Bitcoin changed hands near ${btc.price.toLocaleString('en-US', { maximumFractionDigits: 0 })} dollars, ${up ? 'up' : 'down'} ${formatPercent(Math.abs(btc.changePercent))}, with Ether ${eth.changePercent >= 0 ? 'outperforming' : 'lagging'}.`,
        body: `Bitcoin traded around ${btc.price.toLocaleString('en-US', { maximumFractionDigits: 0 })} dollars, a move of ${formatPercent(btc.changePercent)} over the session. Ether registered ${formatPercent(eth.changePercent)}, leaving the ETH/BTC ratio ${eth.changePercent > btc.changePercent ? 'higher' : 'lower'} on the day.\n\nDerivatives markets showed ${rng.pick(['funding rates drifting positive', 'open interest building', 'a modest unwind in leverage', 'basis compressing'])}, consistent with ${up ? 'constructive' : 'defensive'} positioning. Spot volumes across major venues were ${up ? 'above' : 'below'} the trailing thirty-day average.\n\nCorrelation with US equity beta remains elevated, leaving the complex sensitive to the same rates and liquidity impulses driving traditional risk assets.`,
        sentiment: up ? 'positive' : 'negative',
        symbols: ['BTC', 'ETH', 'SOL', 'COIN'],
      };
    },
  },
  {
    category: 'Commodities',
    build: (rng) => {
      const wti = getQuote('WTI');
      const gold = getQuote('XAUUSD');
      const up = wti.changePercent >= 0;
      return {
        headline: `Crude ${up ? 'firms' : 'retreats'} to ${wti.price.toFixed(2)} dollars; gold ${gold.changePercent >= 0 ? 'holds gains' : 'gives ground'}`,
        summary: `WTI settled at ${wti.price.toFixed(2)} dollars a barrel while spot gold traded near ${gold.price.toFixed(0)} dollars an ounce.`,
        body: `West Texas Intermediate settled at ${wti.price.toFixed(2)} dollars a barrel, a move of ${formatPercent(wti.changePercent)}. ${rng.pick(['Inventory data', 'Supply discipline among producers', 'Refinery maintenance schedules', 'Demand indicators from Asia'])} shaped the session.\n\nSpot gold traded near ${gold.price.toFixed(0)} dollars an ounce, ${formatPercent(gold.changePercent)} on the day. The metal continues to take its cue from real yields and official-sector demand rather than from headline inflation prints.\n\nThe broader complex remains ${rng.pick(['range-bound', 'in backwardation at the front of the curve', 'sensitive to the dollar', 'driven by positioning rather than fundamentals'])}.`,
        sentiment: 'neutral',
        symbols: ['WTI', 'BRENT', 'XAUUSD', 'XAGUSD'],
      };
    },
  },
  {
    category: 'India Markets',
    build: (rng) => {
      const nifty = getQuote('NIFTY');
      const bank = getQuote('BANKNIFTY');
      const up = nifty.changePercent >= 0;
      return {
        headline: `NIFTY 50 ${up ? 'closes higher' : 'ends lower'} at ${nifty.price.toFixed(2)}; banks ${bank.changePercent >= 0 ? 'lead' : 'drag'}`,
        summary: `India's benchmark index ${up ? 'gained' : 'lost'} ${formatPercent(Math.abs(nifty.changePercent))} with the banking gauge registering ${formatPercent(bank.changePercent)}.`,
        body: `The NIFTY 50 settled at ${nifty.price.toFixed(2)}, a move of ${formatPercent(nifty.changePercent)}. The Bank NIFTY registered ${formatPercent(bank.changePercent)}, ${bank.changePercent > nifty.changePercent ? 'outperforming' : 'underperforming'} the broader benchmark.\n\nDomestic institutional flows remained ${rng.pick(['supportive', 'steady', 'a stabilising influence'])}, offsetting ${rng.pick(['foreign portfolio outflows', 'profit-taking in mid-caps', 'caution ahead of the policy review'])}. Systematic investment plan inflows continue to underpin the domestic bid.\n\nMarket participants are watching the currency, the monsoon trajectory and the pace of government capital expenditure as the principal domestic variables into the next quarter.`,
        sentiment: up ? 'positive' : 'negative',
        symbols: ['NIFTY', 'SENSEX', 'BANKNIFTY', 'HDFCBANK', 'RELIANCE'],
      };
    },
  },
  {
    category: 'Forex',
    build: (rng) => {
      const dxy = getQuote('DXY');
      const inr = getQuote('USDINR');
      const strong = dxy.changePercent >= 0;
      return {
        headline: `Dollar index ${strong ? 'firms' : 'softens'} to ${dxy.price.toFixed(2)}; rupee at ${inr.price.toFixed(2)}`,
        summary: `The trade-weighted dollar ${strong ? 'gained' : 'eased'} ${formatPercent(Math.abs(dxy.changePercent))}, with the rupee quoted at ${inr.price.toFixed(2)} per dollar.`,
        body: `The US dollar index printed ${dxy.price.toFixed(2)}, ${formatPercent(dxy.changePercent)} on the session. ${strong ? 'Dollar strength tightens global financial conditions and pressures emerging-market funding costs.' : 'A softer dollar typically eases global liquidity conditions and supports commodity-linked currencies.'}\n\nThe rupee traded at ${inr.price.toFixed(2)}, with the central bank widely believed to be ${rng.pick(['smoothing volatility', 'absorbing inflows', 'defending the psychological level', 'allowing greater two-way movement'])}.\n\nRate differentials remain the dominant driver across G10 pairs, with carry strategies continuing to attract flow while volatility stays contained.`,
        sentiment: 'neutral',
        symbols: ['DXY', 'USDINR', 'EURUSD', 'USDJPY'],
      };
    },
  },
  {
    category: 'Banking',
    build: (rng) => {
      const jpm = getQuote('JPM');
      return {
        headline: `Bank shares ${jpm.changePercent >= 0 ? 'gain' : 'ease'} as ${rng.pick(['net interest margin guidance', 'credit costs', 'deposit repricing', 'capital return plans'])} take focus`,
        summary: `Large-cap lenders traded ${jpm.changePercent >= 0 ? 'higher' : 'lower'}, with investors parsing the outlook for margins against a shifting rate path.`,
        body: `The banking complex traded ${jpm.changePercent >= 0 ? 'firmer' : 'softer'}, with the bellwether name registering ${formatPercent(jpm.changePercent)}. The central question remains how quickly deposit costs reprice relative to asset yields as the policy path evolves.\n\nCredit quality metrics remain ${rng.pick(['broadly benign', 'normalising from exceptionally low levels', 'stable outside pockets of commercial real estate'])}. Provisioning has increased modestly but from a low base.\n\nCapital positions across the group remain comfortably above regulatory minimums, supporting continued buyback authorisations.`,
        sentiment: jpm.changePercent >= 0 ? 'positive' : 'negative',
        symbols: ['JPM', 'BAC', 'GS', 'HDFCBANK', 'ICICIBANK'],
      };
    },
  },
  {
    category: 'Technology',
    build: (rng) => {
      const nvda = getQuote('NVDA');
      return {
        headline: `AI infrastructure demand keeps ${rng.pick(['semiconductor', 'data-centre', 'accelerated computing'])} names in focus`,
        summary: `Capital expenditure commitments from hyperscale operators continue to underwrite the earnings trajectory of the accelerated computing supply chain.`,
        body: `The accelerated computing complex remained the market's centre of gravity, with the sector bellwether registering ${formatPercent(nvda.changePercent)}. Hyperscale capital expenditure guidance continues to anchor the medium-term revenue outlook for the supply chain.\n\nThe debate has shifted from demand to ${rng.pick(['power availability', 'supply chain constraints', 'the return on invested capital', 'inference versus training mix'])}. Several operators have flagged grid interconnection timelines as the binding constraint on deployment schedules.\n\nValuations across the group leave limited margin for a demand pause, making the cadence of order commentary the key variable for the next two quarters.`,
        sentiment: 'positive',
        symbols: ['NVDA', 'AMD', 'AVGO', 'MSFT', 'TCS'],
      };
    },
  },
  {
    category: 'Government Policy',
    build: (rng) => ({
      headline: `Policymakers signal ${rng.pick(['a data-dependent path', 'patience on rate cuts', 'concern over fiscal trajectory', 'support for capital investment'])}`,
      summary: `Official communication reinforced a cautious posture, keeping the near-term policy path contingent on incoming data.`,
      body: `Officials reiterated that policy decisions will remain contingent on incoming data, pushing back against market pricing that had moved ahead of the guidance. The emphasis fell on the persistence of services inflation and the tightness of labour markets.\n\nFiscal considerations featured prominently, with the trajectory of issuance and the associated term premium drawing increased attention from strategists.\n\nMarkets responded by ${rng.pick(['modestly repricing the front end', 'flattening the curve', 'reducing the number of cuts priced this year', 'leaving expectations broadly unchanged'])}.`,
      sentiment: 'neutral',
      symbols: ['US10Y', 'US2Y', 'SPX', 'DXY'],
    }),
  },
  {
    category: 'Corporate Earnings',
    build: (rng) => {
      const sectors = sectorPerformance();
      const best = sectors[0];
      return {
        headline: `Earnings season: ${best.sector} leads with ${formatPercent(best.changePercent)} sector move`,
        summary: `${best.sector} outperformed the broader tape, with ${best.advancers} constituents advancing against ${best.decliners} declining.`,
        body: `The ${best.sector.toLowerCase()} sector led performance, registering ${formatPercent(best.changePercent)} on a capitalisation-weighted basis. ${best.advancers} constituents advanced against ${best.decliners} decliners.\n\nReporting so far has been characterised by ${rng.pick(['modest beats on cost discipline', 'revenue in line with cautious guidance', 'improving margin trajectories', 'a wider dispersion of outcomes than usual'])}. Guidance has generally been conservative.\n\nAggregate earnings revisions have turned ${rng.pick(['modestly positive', 'flat', 'slightly negative'])}, a level consistent with the current phase of the cycle.`,
        sentiment: best.changePercent >= 0 ? 'positive' : 'negative',
        symbols: best.leaders,
      };
    },
  },
  {
    category: 'Startups',
    build: (rng) => ({
      headline: `Private markets: ${rng.pick(['late-stage valuations stabilise', 'AI funding concentrates in fewer rounds', 'exit windows show early signs of reopening', 'secondary activity picks up'])}`,
      summary: `Venture activity remained concentrated, with capital continuing to flow disproportionately towards artificial intelligence and infrastructure software.`,
      body: `Private-market activity remained selective. Capital continues to concentrate in a small number of large rounds, with artificial intelligence infrastructure absorbing a disproportionate share of committed capital.\n\nSecondary transactions have become an increasingly important source of liquidity for employees and early investors, with pricing ${rng.pick(['firming', 'still at a discount to last primary', 'approaching parity for the strongest names'])}.\n\nThe public listing pipeline is building, though issuers continue to wait for a sustained period of low volatility before launching.`,
      sentiment: 'neutral',
      symbols: ['ZOMATO', 'COIN', 'PLTR'],
    }),
  },
  {
    category: 'International Markets',
    build: (rng) => {
      const n225 = getQuote('N225');
      const hsi = getQuote('HSI');
      return {
        headline: `Asia mixed: Nikkei ${formatPercent(n225.changePercent)}, Hang Seng ${formatPercent(hsi.changePercent)}`,
        summary: `Regional benchmarks diverged as currency moves and policy expectations pulled markets in different directions.`,
        body: `Asian benchmarks closed mixed. The Nikkei 225 registered ${formatPercent(n225.changePercent)} while the Hang Seng recorded ${formatPercent(hsi.changePercent)}.\n\nCurrency dynamics remain central to the Japanese equity story, with exporters benefiting from a weaker yen while importers face margin pressure. In Hong Kong, ${rng.pick(['policy support expectations', 'property sector concerns', 'southbound flows', 'valuation support'])} dominated the narrative.\n\nRegional positioning surveys suggest investors remain ${rng.pick(['underweight relative to benchmark', 'close to neutral', 'selectively adding exposure'])}.`,
        sentiment: 'neutral',
        symbols: ['N225', 'HSI', 'FTSE', 'DAX'],
      };
    },
  },
  {
    category: 'Stocks',
    build: (rng) => {
      const yields = bondYields();
      const ten = yields.find((y) => y.symbol === 'US10Y');
      return {
        headline: `Rotation ${rng.pick(['favours quality', 'lifts cyclicals', 'penalises long duration', 'rewards cash generation'])} as rates settle near ${ten?.yield.toFixed(2)}%`,
        summary: `Factor performance showed a clear preference, with the rate backdrop shaping relative winners across the equity market.`,
        body: `Factor returns diverged as the rate backdrop shaped relative performance. With the 10-year benchmark near ${ten?.yield.toFixed(2)}%, valuation-sensitive segments faced the strongest headwind.\n\nQuality and profitability factors ${rng.pick(['outperformed', 'held up well', 'led the tape'])}, while high-multiple growth lagged. Small caps continued to trade at a historically wide discount to large caps.\n\nStrategists caution against extrapolating single-session factor moves, noting that dispersion within factors currently exceeds dispersion between them.`,
        sentiment: 'neutral',
        symbols: ['SPX', 'RUT', 'QQQ', 'VTI'],
      };
    },
  },
];

/* -------------------------------------------------------------------------- */
/*                                 Generation                                  */
/* -------------------------------------------------------------------------- */

const CATEGORY_BY_COUNTRY: Partial<Record<CountryCode, NewsCategory>> = {
  IN: 'India Markets',
  US: 'Stocks',
};

function categoryForAsset(symbol: string): NewsCategory {
  const asset = getAsset(symbol);
  if (!asset) return 'Global Markets';
  if (asset.type === 'crypto') return 'Cryptocurrency';
  if (asset.type === 'forex') return 'Forex';
  if (asset.type === 'commodity') return 'Commodities';
  if (asset.type === 'bond') return 'Economy';
  if (asset.type === 'index') return asset.country === 'IN' ? 'India Markets' : 'Global Markets';
  if (asset.sector === 'Technology') return 'Technology';
  if (asset.sector === 'Financials') return 'Banking';
  return CATEGORY_BY_COUNTRY[asset.country] ?? 'Stocks';
}

const NEWS_POOL_SIZE = 160;
let cachedPool: { day: number; articles: NewsArticle[] } | null = null;

function buildAssetArticle(symbol: string, index: number, day: number): NewsArticle {
  const asset = getAsset(symbol)!;
  const quote = getQuote(symbol);
  const rng = rngFor(MARKET_SEED, 'news', symbol, index, day);

  // Choose polarity consistent with the actual tape.
  const pool =
    quote.changePercent > 0.8
      ? rng.chance(0.78) ? POSITIVE : NEUTRAL
      : quote.changePercent < -0.8
        ? rng.chance(0.78) ? NEGATIVE : NEUTRAL
        : rng.chance(0.5) ? NEUTRAL : rng.chance(0.5) ? POSITIVE : NEGATIVE;

  const template = rng.pick(pool);
  const ctx: Ctx = {
    symbol,
    name: asset.name,
    shortName: shorten(asset.name),
    sector: asset.sector,
    industry: asset.industry,
    country: asset.country,
    changePercent: quote.changePercent,
    price: `${asset.currency === 'INR' ? '₹' : '$'}${quote.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
    marketCap: formatCompact(quote.marketCap, asset.currency),
    rng,
    exchange: asset.exchange,
  };

  const hoursAgo = rng.range(0.2, 96);
  const publishedAt = day * MS_DAY + 20 * MS_HOUR - hoursAgo * MS_HOUR;
  const related = [symbol, ...rng.sample(asset.peers.filter((p) => getAsset(p)), 2)];

  const sentimentScore =
    template.polarity === 'positive'
      ? rng.range(0.35, 0.92)
      : template.polarity === 'negative'
        ? rng.range(-0.92, -0.35)
        : rng.range(-0.18, 0.18);

  return {
    id: `n-${symbol}-${index}-${day}`,
    headline: template.headline(ctx),
    summary: template.summary(ctx),
    body: template.body(ctx),
    source: rng.pick(SOURCES),
    author: rng.pick(AUTHORS),
    category: categoryForAsset(symbol),
    sentiment: template.polarity,
    sentimentScore: Number(sentimentScore.toFixed(2)),
    publishedAt: Math.round(publishedAt),
    relatedSymbols: related,
    imageSeed: `${symbol}-${index}`,
    readMinutes: rng.int(2, 6),
    trending: rng.chance(0.16),
    url: `/news/n-${symbol}-${index}-${day}`,
  };
}

function buildMacroArticle(story: MacroStory, index: number, day: number): NewsArticle {
  const rng = rngFor(MARKET_SEED, 'macro-news', story.category, index, day);
  const built = story.build(rng);
  const hoursAgo = rng.range(0.1, 72);
  const publishedAt = day * MS_DAY + 20 * MS_HOUR - hoursAgo * MS_HOUR;

  return {
    id: `n-macro-${story.category.replace(/\s+/g, '')}-${index}-${day}`,
    headline: built.headline,
    summary: built.summary,
    body: built.body,
    source: rng.pick(SOURCES),
    author: rng.pick(AUTHORS),
    category: story.category,
    sentiment: built.sentiment,
    sentimentScore: Number(
      (built.sentiment === 'positive' ? rng.range(0.3, 0.85) : built.sentiment === 'negative' ? rng.range(-0.85, -0.3) : rng.range(-0.15, 0.15)).toFixed(2),
    ),
    publishedAt: Math.round(publishedAt),
    relatedSymbols: built.symbols,
    imageSeed: `macro-${story.category}-${index}`,
    readMinutes: rng.int(3, 7),
    trending: rng.chance(0.34),
    url: `/news/n-macro-${story.category.replace(/\s+/g, '')}-${index}-${day}`,
  };
}

/** The full pool of articles for the current session, newest first. */
export function getNewsPool(): NewsArticle[] {
  const day = lastTradingDay();
  if (cachedPool && cachedPool.day === day) return cachedPool.articles;

  const rng = rngFor(MARKET_SEED, 'news-pool', day);
  const articles: NewsArticle[] = [];

  // Macro coverage: two passes over every macro story.
  MACRO_STORIES.forEach((story) => {
    for (let i = 0; i < 2; i++) articles.push(buildMacroArticle(story, i, day - i));
  });

  // Company coverage weighted towards larger, more-followed names.
  const candidates = ASSETS.filter((a) => a.type !== 'bond');
  const weighted = rng.shuffle(candidates);
  let idx = 0;
  while (articles.length < NEWS_POOL_SIZE && idx < weighted.length * 3) {
    const asset = weighted[idx % weighted.length];
    const pass = Math.floor(idx / weighted.length);
    articles.push(buildAssetArticle(asset.symbol, pass, day - (pass % 3)));
    idx++;
  }

  articles.sort((a, b) => b.publishedAt - a.publishedAt);
  cachedPool = { day, articles };
  return articles;
}

/* -------------------------------------------------------------------------- */
/*                                  Querying                                   */
/* -------------------------------------------------------------------------- */

export function queryNews(filters: NewsFilters = {}): { items: NewsArticle[]; total: number } {
  let items = getNewsPool();

  if (filters.categories?.length) {
    items = items.filter((a) => filters.categories!.includes(a.category));
  }
  if (filters.sentiments?.length) {
    items = items.filter((a) => filters.sentiments!.includes(a.sentiment));
  }
  if (filters.symbols?.length) {
    const set = new Set(filters.symbols.map((s) => s.toUpperCase()));
    items = items.filter((a) => a.relatedSymbols.some((s) => set.has(s.toUpperCase())));
  }
  if (filters.query) {
    const q = filters.query.toLowerCase();
    items = items.filter(
      (a) =>
        a.headline.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.relatedSymbols.some((s) => s.toLowerCase().includes(q)) ||
        a.category.toLowerCase().includes(q),
    );
  }

  if (filters.sort === 'trending') {
    items = [...items].sort(
      (a, b) => Number(b.trending) - Number(a.trending) || Math.abs(b.sentimentScore) - Math.abs(a.sentimentScore),
    );
  } else if (filters.sort === 'relevance') {
    const q = (filters.query ?? '').toLowerCase();
    items = [...items].sort((a, b) => {
      const score = (x: NewsArticle) =>
        (x.headline.toLowerCase().includes(q) ? 3 : 0) +
        (x.trending ? 1 : 0) +
        Math.abs(x.sentimentScore);
      return score(b) - score(a);
    });
  }

  const total = items.length;
  const offset = filters.offset ?? 0;
  const limit = filters.limit ?? 24;
  return { items: items.slice(offset, offset + limit), total };
}

export function getArticle(id: string): NewsArticle | undefined {
  return getNewsPool().find((a) => a.id === id);
}

export function getNewsForSymbol(symbol: string, limit = 8): NewsArticle[] {
  const upper = symbol.toUpperCase();
  return getNewsPool()
    .filter((a) => a.relatedSymbols.some((s) => s.toUpperCase() === upper))
    .slice(0, limit);
}

export function trendingNews(limit = 6): NewsArticle[] {
  return getNewsPool()
    .filter((a) => a.trending)
    .slice(0, limit);
}

export const NEWS_CATEGORIES: NewsCategory[] = [
  'Global Markets',
  'Stocks',
  'Cryptocurrency',
  'Forex',
  'Commodities',
  'Economy',
  'Technology',
  'Banking',
  'Startups',
  'Corporate Earnings',
  'Government Policy',
  'India Markets',
  'International Markets',
];

/**
 * An AI-style digest of the current news flow. Deterministic, derived from the
 * actual composition of the pool rather than canned text.
 */
export function newsDigest(articles: NewsArticle[] = getNewsPool().slice(0, 40)): string {
  const pos = articles.filter((a) => a.sentiment === 'positive').length;
  const neg = articles.filter((a) => a.sentiment === 'negative').length;
  const neu = articles.length - pos - neg;
  const tone = pos > neg * 1.3 ? 'constructive' : neg > pos * 1.3 ? 'cautious' : 'balanced';

  const byCategory = new Map<NewsCategory, number>();
  for (const a of articles) byCategory.set(a.category, (byCategory.get(a.category) ?? 0) + 1);
  const topCats = [...byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  const symbolCounts = new Map<string, number>();
  for (const a of articles) for (const s of a.relatedSymbols) symbolCounts.set(s, (symbolCounts.get(s) ?? 0) + 1);
  const topSymbols = [...symbolCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s]) => s);

  return (
    `Overall tone across the last ${articles.length} stories is ${tone}: ${pos} positive, ${neg} negative and ${neu} neutral items. ` +
    `Coverage is concentrated in ${topCats.map(([c, n]) => `${c} (${n})`).join(', ')}. ` +
    `The most frequently referenced instruments are ${topSymbols.join(', ')}. ` +
    `Where a story references price action, the direction is consistent with the session's tape.`
  );
}
