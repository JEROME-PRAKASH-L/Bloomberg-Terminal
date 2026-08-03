/**
 * FinSphere AI — deterministic market analysis engine.
 *
 * This is not a language model. It is an intent classifier over a set of
 * analysis handlers, each of which reads the *live* simulated market state and
 * composes a genuine answer: real numbers, real rankings, real portfolio maths.
 * Ask "what are today's top gainers" and it computes them; ask it to analyse a
 * portfolio and it runs the same valuation code the portfolio page uses.
 *
 * Every response is educational in nature and explicitly not investment advice.
 */

import type { ChatAttachment } from '@/types/app';
import type { PortfolioSummary } from '@/types/app';
import type { Quote } from '@/types/market';
import {
  bondYields,
  getQuote,
  marketBreadth,
  marketOverview,
  mostActive,
  sectorPerformance,
  sentimentGauge,
  topGainers,
  topLosers,
  yieldCurveSpread,
} from '@/lib/market/quotes';
import { getDailySeries, performanceOver } from '@/lib/market/series';
import { technicalSnapshot } from '@/lib/market/indicators';
import { getFundamentals } from '@/lib/market/fundamentals';
import { getNewsPool, newsDigest, getNewsForSymbol } from '@/lib/market/news';
import { upcomingHighImpact } from '@/lib/market/calendar';
import { resolveSymbol } from '@/lib/market/search';
import { ASSETS, getAsset } from '@/lib/market/universe';
import { getScreenerRows } from '@/lib/market/screener';
import { formatCompact, formatPercent, formatPrice, formatNumber } from '@/lib/utils/format';

export interface AiResponse {
  content: string;
  attachments: ChatAttachment[];
  intent: string;
}

export interface AiContext {
  portfolio?: PortfolioSummary | null;
  watchlistSymbols?: string[];
  currentSymbol?: string | null;
}

/* -------------------------------------------------------------------------- */
/*                              Intent definitions                             */
/* -------------------------------------------------------------------------- */

interface Intent {
  id: string;
  /** Terms that, when present, strongly indicate this intent. */
  patterns: RegExp[];
  weight?: number;
  handler: (query: string, ctx: AiContext) => AiResponse;
}

const DISCLAIMER =
  '\n\n*FinSphere AI provides educational information generated from simulated market data. This is not investment, trading, tax or financial advice.*';

const fmtQuoteLine = (q: Quote): string =>
  `**${q.symbol}** — ${q.name}: ${formatPrice(q.price, q.currency)} (${formatPercent(q.changePercent)})`;

/* -------------------------------------------------------------------------- */
/*                                  Handlers                                   */
/* -------------------------------------------------------------------------- */

function handleGainers(): AiResponse {
  const gainers = topGainers({ limit: 8 });
  const breadth = marketBreadth();
  const lines = gainers.map((q, i) => `${i + 1}. ${fmtQuoteLine(q)} · Vol ${formatCompact(q.volume)}`);

  return {
    intent: 'top-gainers',
    content:
      `Here are today's strongest performers across the tracked equity universe.\n\n${lines.join('\n')}\n\n` +
      `Market breadth is running ${breadth.advancers} advancers to ${breadth.decliners} decliners ` +
      `(A/D ratio ${breadth.advanceDeclineRatio}), with ${breadth.newHighs} names at fresh 52-week highs. ` +
      `${breadth.advanceDeclineRatio > 1.5 ? 'Participation is broad, which typically supports the durability of a move.' : breadth.advanceDeclineRatio < 0.7 ? 'Leadership is narrow — gains are concentrated in relatively few names.' : 'Breadth is roughly balanced, suggesting a mixed rather than directional session.'}` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'Top Gainers', symbols: gainers.map((q) => q.symbol) },
      {
        kind: 'bar-chart',
        title: 'Change %',
        unit: '%',
        data: gainers.map((q) => ({ label: q.symbol, value: q.changePercent })),
      },
    ],
  };
}

function handleLosers(): AiResponse {
  const losers = topLosers({ limit: 8 });
  const lines = losers.map((q, i) => `${i + 1}. ${fmtQuoteLine(q)} · Vol ${formatCompact(q.volume)}`);
  const sectors = sectorPerformance();
  const worst = sectors[sectors.length - 1];

  return {
    intent: 'top-losers',
    content:
      `These are today's weakest names on the tape.\n\n${lines.join('\n')}\n\n` +
      `At the sector level, **${worst.sector}** is the laggard at ${formatPercent(worst.changePercent)}, ` +
      `with ${worst.decliners} of its constituents lower. When a decline is sector-wide rather than name-specific, ` +
      `it usually points to a common factor — rates, commodity input costs or a regulatory headline — rather than company execution.` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'Top Losers', symbols: losers.map((q) => q.symbol) },
      {
        kind: 'bar-chart',
        title: 'Change %',
        unit: '%',
        data: losers.map((q) => ({ label: q.symbol, value: q.changePercent })),
      },
    ],
  };
}

function handleMarketSummary(): AiResponse {
  const ov = marketOverview();
  const spx = getQuote('SPX');
  const nifty = getQuote('NIFTY');
  const btc = getQuote('BTC');
  const gold = getQuote('XAUUSD');
  const wti = getQuote('WTI');
  const us10y = getQuote('US10Y');
  const gauge = ov.sentiment;
  const curve = yieldCurveSpread();
  const best = ov.sectors[0];
  const worst = ov.sectors[ov.sectors.length - 1];

  return {
    intent: 'market-summary',
    content:
      `**Market summary — cross-asset view**\n\n` +
      `Equities: the S&P 500 is at ${formatNumber(spx.price)} (${formatPercent(spx.changePercent)}) and the NIFTY 50 at ` +
      `${formatNumber(nifty.price)} (${formatPercent(nifty.changePercent)}). Breadth reads ${ov.breadth.advancers} up versus ` +
      `${ov.breadth.decliners} down.\n\n` +
      `Sectors: **${best.sector}** leads at ${formatPercent(best.changePercent)}; **${worst.sector}** lags at ${formatPercent(worst.changePercent)}.\n\n` +
      `Rates: the US 10-year sits at ${us10y.price.toFixed(3)}% and the 2s10s spread is ${curve} bps — ` +
      `${curve < 0 ? 'still inverted, historically a late-cycle signal' : 'positively sloped, consistent with a normalising cycle'}.\n\n` +
      `Commodities and digital assets: gold ${formatPrice(gold.price, 'USD')} (${formatPercent(gold.changePercent)}), ` +
      `WTI crude ${formatPrice(wti.price, 'USD')} (${formatPercent(wti.changePercent)}), Bitcoin ${formatPrice(btc.price, 'USD')} (${formatPercent(btc.changePercent)}).\n\n` +
      `Sentiment: the composite gauge reads **${gauge.score}/100 — ${gauge.label}**, versus ${gauge.weekAgo} a week ago. ` +
      `${gauge.score > 70 ? 'Elevated readings have historically coincided with stretched positioning.' : gauge.score < 30 ? 'Depressed readings often accompany capitulation, though they are not timing signals.' : 'The reading sits in neutral territory.'}` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'Key Benchmarks', symbols: ['SPX', 'NDX', 'NIFTY', 'US10Y', 'BTC', 'XAUUSD', 'WTI', 'DXY'] },
      {
        kind: 'bar-chart',
        title: 'Sector Performance',
        unit: '%',
        data: ov.sectors.map((s) => ({ label: s.sector, value: s.changePercent })),
      },
      {
        kind: 'metric-grid',
        title: 'Market Internals',
        metrics: [
          { label: 'Advancers', value: String(ov.breadth.advancers), tone: 'up' },
          { label: 'Decliners', value: String(ov.breadth.decliners), tone: 'down' },
          { label: 'New Highs', value: String(ov.breadth.newHighs), tone: 'up' },
          { label: 'New Lows', value: String(ov.breadth.newLows), tone: 'down' },
          { label: 'Sentiment', value: `${gauge.score} · ${gauge.label}`, tone: gauge.score >= 50 ? 'up' : 'down' },
          { label: '2s10s Spread', value: `${curve} bps`, tone: curve >= 0 ? 'up' : 'down' },
        ],
      },
    ],
  };
}

function handleStockAnalysis(query: string, ctx: AiContext): AiResponse {
  const symbol = extractSymbol(query) ?? ctx.currentSymbol ?? null;
  if (!symbol) {
    return {
      intent: 'stock-analysis',
      content:
        'Tell me which instrument you would like analysed — for example "explain NVDA performance" or "analyse RELIANCE".' +
        DISCLAIMER,
      attachments: [],
    };
  }

  const asset = getAsset(symbol)!;
  const q = getQuote(symbol);
  const tech = technicalSnapshot(getDailySeries(symbol));
  const f = getFundamentals(symbol);
  const perf1m = performanceOver(symbol, '1M');
  const perf6m = performanceOver(symbol, '6M');
  const perf1y = performanceOver(symbol, '1Y');
  const rangePos =
    q.weekHigh52 > q.weekLow52
      ? ((q.price - q.weekLow52) / (q.weekHigh52 - q.weekLow52)) * 100
      : 50;

  const trend =
    q.price > tech.sma50 && tech.sma50 > tech.sma200
      ? 'a confirmed uptrend — price above the 50-day, which is itself above the 200-day'
      : q.price < tech.sma50 && tech.sma50 < tech.sma200
        ? 'a confirmed downtrend — price below both the 50-day and 200-day averages'
        : 'a mixed trend structure, with price and moving averages not yet aligned';

  const rsiRead =
    tech.rsi14 > 70
      ? `RSI at ${tech.rsi14.toFixed(1)} is in overbought territory, which often precedes consolidation rather than an immediate reversal`
      : tech.rsi14 < 30
        ? `RSI at ${tech.rsi14.toFixed(1)} is oversold, a condition that can persist in a strong downtrend`
        : `RSI at ${tech.rsi14.toFixed(1)} is neutral, leaving room for movement in either direction`;

  return {
    intent: 'stock-analysis',
    content:
      `**${asset.name} (${symbol}) — analysis**\n\n` +
      `**Price action.** ${symbol} trades at ${formatPrice(q.price, asset.currency)}, ${formatPercent(q.changePercent)} on the session. ` +
      `Over the last month it has returned ${formatPercent(perf1m)}, over six months ${formatPercent(perf6m)}, and over twelve months ${formatPercent(perf1y)}. ` +
      `It sits ${rangePos.toFixed(0)}% of the way through its 52-week range of ${formatPrice(q.weekLow52, asset.currency)} to ${formatPrice(q.weekHigh52, asset.currency)}.\n\n` +
      `**Technicals.** The chart shows ${trend}. ${rsiRead}. MACD is ${tech.macd > tech.macdSignal ? 'above' : 'below'} its signal line, ` +
      `implying ${tech.macd > tech.macdSignal ? 'positive' : 'negative'} momentum. The aggregate technical score is ${tech.signalScore} ` +
      `(${tech.signal.replace('-', ' ')}). Nearest support sits at ${tech.support.length ? formatPrice(tech.support[0], asset.currency) : 'no clearly-defined level'} ` +
      `and resistance at ${tech.resistance.length ? formatPrice(tech.resistance[0], asset.currency) : 'no clearly-defined level'}.\n\n` +
      `**Fundamentals.** Market capitalisation is ${formatCompact(q.marketCap, asset.currency)}. ` +
      `Trailing P/E is ${asset.peRatio ? `${asset.peRatio.toFixed(1)}×` : 'not meaningful'}, ` +
      `net margin ${f.keyStats.profitMargin.toFixed(1)}%, return on equity ${f.keyStats.returnOnEquity.toFixed(1)}% and ` +
      `debt-to-equity ${f.keyStats.debtToEquity.toFixed(2)}. Revenue grew ${formatPercent(f.keyStats.revenueGrowth)} in the latest fiscal year ` +
      `and earnings ${formatPercent(f.keyStats.earningsGrowth)}.\n\n` +
      `**Street view.** ${f.analystRating.analystCount} analysts cover the name with a consensus of **${f.analystRating.consensus}**. ` +
      `The mean target is ${formatPrice(f.analystRating.targetMean, asset.currency)}, implying ` +
      `${formatPercent(((f.analystRating.targetMean - q.price) / q.price) * 100)} from here.\n\n` +
      `**Risk.** Composite risk score is ${f.risk.overall}/100. ${f.risk.notes[0]}` +
      DISCLAIMER,
    attachments: [
      {
        kind: 'metric-grid',
        title: `${symbol} Key Metrics`,
        metrics: [
          { label: 'Price', value: formatPrice(q.price, asset.currency), tone: q.changePercent >= 0 ? 'up' : 'down' },
          { label: 'Day Change', value: formatPercent(q.changePercent), tone: q.changePercent >= 0 ? 'up' : 'down' },
          { label: '1Y Return', value: formatPercent(perf1y), tone: perf1y >= 0 ? 'up' : 'down' },
          { label: 'Market Cap', value: formatCompact(q.marketCap, asset.currency) },
          { label: 'P/E', value: asset.peRatio ? `${asset.peRatio.toFixed(1)}×` : '—' },
          { label: 'RSI (14)', value: tech.rsi14.toFixed(1), tone: tech.rsi14 > 70 ? 'down' : tech.rsi14 < 30 ? 'up' : 'neutral' },
          { label: 'Technical Signal', value: tech.signal.replace('-', ' '), tone: tech.signalScore >= 18 ? 'up' : tech.signalScore <= -18 ? 'down' : 'neutral' },
          { label: 'Risk Score', value: `${f.risk.overall}/100`, tone: f.risk.overall > 60 ? 'down' : 'up' },
        ],
      },
      { kind: 'links', title: 'Explore', links: [{ label: `Open ${symbol} detail page`, href: `/markets/${symbol}` }] },
    ],
  };
}

function handleCompare(query: string): AiResponse {
  const symbols = extractSymbols(query, 4);
  if (symbols.length < 2) {
    return {
      intent: 'compare',
      content:
        'Name two or more instruments to compare — for example "compare AAPL and MSFT" or "TCS vs INFY".' + DISCLAIMER,
      attachments: [],
    };
  }

  const rows = symbols.map((s) => {
    const asset = getAsset(s)!;
    const q = getQuote(s);
    const f = getFundamentals(s);
    const tech = technicalSnapshot(getDailySeries(s));
    return { asset, q, f, tech, perf1y: performanceOver(s, '1Y') };
  });

  const winnerPerf = [...rows].sort((a, b) => b.perf1y - a.perf1y)[0];
  const cheapest = [...rows]
    .filter((r) => r.asset.peRatio != null)
    .sort((a, b) => (a.asset.peRatio ?? 0) - (b.asset.peRatio ?? 0))[0];
  const strongest = [...rows].sort((a, b) => b.f.keyStats.returnOnEquity - a.f.keyStats.returnOnEquity)[0];

  const body = rows
    .map(
      (r) =>
        `**${r.asset.symbol} — ${r.asset.name}**\n` +
        `· Price ${formatPrice(r.q.price, r.asset.currency)} (${formatPercent(r.q.changePercent)})\n` +
        `· Market cap ${formatCompact(r.q.marketCap, r.asset.currency)}\n` +
        `· P/E ${r.asset.peRatio ? `${r.asset.peRatio.toFixed(1)}×` : 'n/m'} · ROE ${r.f.keyStats.returnOnEquity.toFixed(1)}% · D/E ${r.f.keyStats.debtToEquity.toFixed(2)}\n` +
        `· 1-year return ${formatPercent(r.perf1y)} · Technical ${r.tech.signal.replace('-', ' ')}\n` +
        `· Consensus ${r.f.analystRating.consensus} (${r.f.analystRating.analystCount} analysts)`,
    )
    .join('\n\n');

  return {
    intent: 'compare',
    content:
      `**Comparison — ${symbols.join(' vs ')}**\n\n${body}\n\n` +
      `**Read-through.** ${winnerPerf.asset.symbol} has delivered the strongest twelve-month return at ${formatPercent(winnerPerf.perf1y)}. ` +
      `${cheapest ? `${cheapest.asset.symbol} carries the lowest trailing multiple at ${cheapest.asset.peRatio?.toFixed(1)}×.` : 'None of the selected names has a meaningful earnings multiple.'} ` +
      `${strongest.asset.symbol} generates the highest return on equity at ${strongest.f.keyStats.returnOnEquity.toFixed(1)}%. ` +
      `A lower multiple is not automatically better — it usually reflects a difference in growth, capital intensity or cyclicality between the businesses.` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'Side by Side', symbols },
      {
        kind: 'bar-chart',
        title: '1-Year Return',
        unit: '%',
        data: rows.map((r) => ({ label: r.asset.symbol, value: Number(r.perf1y.toFixed(2)) })),
      },
      { kind: 'links', title: 'Open', links: [{ label: 'Full comparison tool', href: `/compare?symbols=${symbols.join(',')}` }] },
    ],
  };
}

function handlePortfolio(_query: string, ctx: AiContext): AiResponse {
  const p = ctx.portfolio;
  if (!p || !p.holdings.length) {
    return {
      intent: 'portfolio-analysis',
      content:
        'I do not see any holdings in your active portfolio yet. Add positions on the Portfolio page and I can analyse allocation, concentration, risk and attribution.' +
        DISCLAIMER,
      attachments: [{ kind: 'links', title: 'Get started', links: [{ label: 'Open Portfolio', href: '/portfolio' }] }],
    };
  }

  const top = p.holdings.slice(0, 5);
  const topWeight = top.reduce((s, h) => s + h.weight, 0);
  const sectorTop = p.bySector[0];

  return {
    intent: 'portfolio-analysis',
    content:
      `**${p.name} — portfolio analysis**\n\n` +
      `**Position.** Total value is ${formatPrice(p.totalValue, p.baseCurrency)} across ${p.holdings.length} holdings, ` +
      `with ${formatPrice(p.cash, p.baseCurrency)} in cash (${((p.cash / p.totalValue) * 100).toFixed(1)}% of the book). ` +
      `Invested capital is ${formatPrice(p.totalInvested, p.baseCurrency)}.\n\n` +
      `**Performance.** Total profit and loss is ${formatPrice(p.totalPL, p.baseCurrency)} (${formatPercent(p.totalPLPercent)}), ` +
      `comprising ${formatPrice(p.unrealizedPL, p.baseCurrency)} unrealised, ${formatPrice(p.realizedPL, p.baseCurrency)} realised and ` +
      `${formatPrice(p.dividendIncome, p.baseCurrency)} of dividend income. Today the book moved ${formatPrice(p.dayChange, p.baseCurrency)} (${formatPercent(p.dayChangePercent)}).\n\n` +
      `**Concentration.** The five largest positions represent ${topWeight.toFixed(1)}% of invested value: ` +
      `${top.map((h) => `${h.symbol} ${h.weight.toFixed(1)}%`).join(', ')}. ` +
      `${topWeight > 60 ? 'That is a concentrated book — single-name outcomes will dominate returns.' : topWeight > 40 ? 'Concentration is moderate and typical of an active portfolio.' : 'The book is well spread across positions.'} ` +
      `The largest sector exposure is **${sectorTop.label}** at ${sectorTop.percent.toFixed(1)}%.\n\n` +
      `**Risk.** Annualised volatility is ${p.volatility.toFixed(1)}%, portfolio beta ${p.beta.toFixed(2)}, Sharpe ratio ${p.sharpe.toFixed(2)} ` +
      `and maximum drawdown ${p.maxDrawdown.toFixed(1)}%. The composite risk score is ${p.riskScore}/100 with a diversification score of ${p.diversification}/100.\n\n` +
      `**Attribution.** Best performer is ${p.bestPerformer?.symbol} at ${formatPercent(p.bestPerformer?.unrealizedPLPercent ?? 0)}; ` +
      `weakest is ${p.worstPerformer?.symbol} at ${formatPercent(p.worstPerformer?.unrealizedPLPercent ?? 0)}.` +
      DISCLAIMER,
    attachments: [
      {
        kind: 'metric-grid',
        title: 'Portfolio Snapshot',
        metrics: [
          { label: 'Total Value', value: formatPrice(p.totalValue, p.baseCurrency) },
          { label: 'Total P&L', value: `${formatPrice(p.totalPL, p.baseCurrency)} (${formatPercent(p.totalPLPercent)})`, tone: p.totalPL >= 0 ? 'up' : 'down' },
          { label: 'Day Change', value: `${formatPrice(p.dayChange, p.baseCurrency)} (${formatPercent(p.dayChangePercent)})`, tone: p.dayChange >= 0 ? 'up' : 'down' },
          { label: 'Volatility', value: `${p.volatility.toFixed(1)}%` },
          { label: 'Beta', value: p.beta.toFixed(2) },
          { label: 'Sharpe', value: p.sharpe.toFixed(2), tone: p.sharpe >= 1 ? 'up' : 'neutral' },
          { label: 'Risk Score', value: `${p.riskScore}/100`, tone: p.riskScore > 60 ? 'down' : 'up' },
          { label: 'Diversification', value: `${p.diversification}/100`, tone: p.diversification >= 60 ? 'up' : 'down' },
        ],
      },
      {
        kind: 'bar-chart',
        title: 'Sector Allocation (%)',
        unit: '%',
        data: p.bySector.map((s) => ({ label: s.label, value: s.percent })),
      },
      { kind: 'quote-table', title: 'Largest Positions', symbols: top.map((h) => h.symbol) },
    ],
  };
}

function handlePortfolioRisk(_query: string, ctx: AiContext): AiResponse {
  const p = ctx.portfolio;
  if (!p || !p.holdings.length) {
    return {
      intent: 'portfolio-risk',
      content: 'Add holdings to your portfolio and I can decompose its risk profile.' + DISCLAIMER,
      attachments: [],
    };
  }

  const risks: string[] = [];
  const top = p.holdings[0];
  if (top.weight > 25) {
    risks.push(
      `**Single-name concentration.** ${top.symbol} is ${top.weight.toFixed(1)}% of invested value. A 20% adverse move in that position alone would cost roughly ${formatPrice((top.marketValue * 0.2), p.baseCurrency)}, or ${((top.weight * 0.2)).toFixed(1)}% of the book.`,
    );
  }
  const sectorTop = p.bySector[0];
  if (sectorTop.percent > 35) {
    risks.push(
      `**Sector concentration.** ${sectorTop.label} accounts for ${sectorTop.percent.toFixed(1)}% of the portfolio. Sector-level shocks — regulation, input costs, a rate move — would hit multiple positions simultaneously.`,
    );
  }
  if (p.beta > 1.2) {
    risks.push(
      `**Market beta.** At ${p.beta.toFixed(2)}, the portfolio amplifies broad-market moves by roughly ${((p.beta - 1) * 100).toFixed(0)}% versus the benchmark. A 10% index drawdown would imply approximately ${(p.beta * 10).toFixed(1)}% here, before idiosyncratic effects.`,
    );
  }
  if (p.volatility > 22) {
    risks.push(
      `**Volatility.** Realised annualised volatility is ${p.volatility.toFixed(1)}%, above a typical diversified equity book. Expect wider month-to-month swings.`,
    );
  }
  if (p.diversification < 55) {
    risks.push(
      `**Diversification.** The diversification score is ${p.diversification}/100. Adding uncorrelated exposures — different sectors, geographies or asset classes — would reduce portfolio variance without necessarily reducing expected return.`,
    );
  }
  const countryTop = p.byCountry[0];
  if (countryTop && countryTop.percent > 70) {
    risks.push(
      `**Geographic concentration.** ${countryTop.percent.toFixed(1)}% of the book sits in ${countryTop.label}, leaving it exposed to a single currency, rate cycle and regulatory regime.`,
    );
  }
  if (p.maxDrawdown < -25) {
    risks.push(
      `**Drawdown history.** The blended holdings would have experienced a ${Math.abs(p.maxDrawdown).toFixed(1)}% peak-to-trough decline over the last twelve months. Position sizing should be able to tolerate a repeat.`,
    );
  }

  if (!risks.length) {
    risks.push(
      'No single risk factor dominates. Concentration, beta and volatility all sit within ranges typical of a diversified portfolio.',
    );
  }

  return {
    intent: 'portfolio-risk',
    content:
      `**Risk assessment — ${p.name}**\n\nComposite risk score: **${p.riskScore}/100**.\n\n${risks.map((r, i) => `${i + 1}. ${r}`).join('\n\n')}\n\n` +
      `**Stress scenarios (illustrative).** A 10% broad-market decline implies roughly ${formatPrice(-p.marketValue * (p.beta * 0.1), p.baseCurrency)}; ` +
      `a 20% decline implies roughly ${formatPrice(-p.marketValue * (p.beta * 0.2), p.baseCurrency)}. These are linear beta approximations and ignore correlation breakdown during stress, which typically makes real outcomes worse.` +
      DISCLAIMER,
    attachments: [
      {
        kind: 'metric-grid',
        title: 'Risk Decomposition',
        metrics: [
          { label: 'Risk Score', value: `${p.riskScore}/100`, tone: p.riskScore > 60 ? 'down' : 'up' },
          { label: 'Volatility', value: `${p.volatility.toFixed(1)}%` },
          { label: 'Beta', value: p.beta.toFixed(2) },
          { label: 'Max Drawdown', value: `${p.maxDrawdown.toFixed(1)}%`, tone: 'down' },
          { label: 'Sharpe', value: p.sharpe.toFixed(2) },
          { label: 'Diversification', value: `${p.diversification}/100` },
          { label: 'Top Position', value: `${top.symbol} ${top.weight.toFixed(1)}%` },
          { label: 'Top Sector', value: `${sectorTop.label} ${sectorTop.percent.toFixed(1)}%` },
        ],
      },
    ],
  };
}

function handleNewsSummary(): AiResponse {
  const pool = getNewsPool().slice(0, 30);
  const digest = newsDigest(pool);
  const top = pool.slice(0, 6);

  return {
    intent: 'news-summary',
    content:
      `**Today's news digest**\n\n${digest}\n\n**Leading stories**\n\n` +
      top.map((a, i) => `${i + 1}. **${a.headline}** — ${a.source} · *${a.sentiment}*\n   ${a.summary}`).join('\n\n') +
      DISCLAIMER,
    attachments: [
      { kind: 'news-list', title: 'Top Stories', ids: top.map((a) => a.id) },
      { kind: 'links', title: 'Read more', links: [{ label: 'Open the news terminal', href: '/news' }] },
    ],
  };
}

function handleDividends(): AiResponse {
  const rows = getScreenerRows()
    .filter((r) => r.dividendYield > 0)
    .sort((a, b) => b.dividendYield - a.dividendYield)
    .slice(0, 10);

  return {
    intent: 'dividend-screen',
    content:
      `**Highest dividend yields in the tracked universe**\n\n` +
      rows
        .map(
          (r, i) =>
            `${i + 1}. **${r.symbol}** — ${r.name}: ${r.dividendYield.toFixed(2)}% yield, ` +
            `P/E ${r.peRatio ? `${r.peRatio.toFixed(1)}×` : 'n/m'}, D/E ${r.debtToEquity.toFixed(2)}`,
        )
        .join('\n') +
      `\n\n**How to read this.** A high headline yield can reflect either a genuinely generous distribution policy or a falling share price. ` +
      `Cross-check the payout ratio and free cash flow cover before treating a yield as sustainable — a yield that rises purely because the price fell is a warning, not an opportunity.` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'High Yield Names', symbols: rows.map((r) => r.symbol) },
      {
        kind: 'bar-chart',
        title: 'Dividend Yield (%)',
        unit: '%',
        data: rows.map((r) => ({ label: r.symbol, value: r.dividendYield })),
      },
      { kind: 'links', title: 'Screen further', links: [{ label: 'Open screener with this filter', href: '/screener?preset=dividend-income' }] },
    ],
  };
}

function handleSectors(): AiResponse {
  const sectors = sectorPerformance();
  return {
    intent: 'sector-performance',
    content:
      `**Sector performance**\n\n` +
      sectors
        .map(
          (s, i) =>
            `${i + 1}. **${s.sector}** ${formatPercent(s.changePercent)} · ${s.advancers} up / ${s.decliners} down · leaders: ${s.leaders.join(', ')}`,
        )
        .join('\n') +
      `\n\nRotation between sectors is usually more informative than the index level itself. Leadership by cyclicals — industrials, materials, energy — ` +
      `tends to accompany improving growth expectations, while defensive leadership in staples, utilities and healthcare often signals the opposite.` +
      DISCLAIMER,
    attachments: [
      {
        kind: 'bar-chart',
        title: 'Sector Performance (%)',
        unit: '%',
        data: sectors.map((s) => ({ label: s.sector, value: s.changePercent })),
      },
      { kind: 'links', title: 'Visualise', links: [{ label: 'Open the heat map', href: '/heatmap' }] },
    ],
  };
}

function handleCrypto(): AiResponse {
  const ov = marketOverview();
  const top = ov.crypto.slice(0, 8);
  const btc = getQuote('BTC');
  const totalCap = ov.crypto.reduce((s, q) => s + q.marketCap, 0);
  const dominance = (btc.marketCap / totalCap) * 100;

  return {
    intent: 'crypto-overview',
    content:
      `**Digital asset overview**\n\n` +
      top.map((q) => `· ${fmtQuoteLine(q)} · cap ${formatCompact(q.marketCap, 'USD')}`).join('\n') +
      `\n\nBitcoin dominance across the tracked set is **${dominance.toFixed(1)}%**. ` +
      `${dominance > 55 ? 'Elevated dominance typically indicates capital consolidating into the largest asset — often a risk-off signal within the complex.' : 'Falling dominance usually reflects rotation into higher-beta assets, which historically accompanies more speculative phases.'} ` +
      `The complex remains highly correlated with broad risk appetite, so equity and rate moves matter as much as crypto-native flows.` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'Digital Assets', symbols: top.map((q) => q.symbol) },
      { kind: 'links', title: 'Explore', links: [{ label: 'Open crypto terminal', href: '/crypto' }] },
    ],
  };
}

function handleForex(): AiResponse {
  const ov = marketOverview();
  return {
    intent: 'forex-overview',
    content:
      `**Foreign exchange**\n\n` +
      ov.forex.map((q) => `· **${q.symbol}** ${formatNumber(q.price, 4)} (${formatPercent(q.changePercent)})`).join('\n') +
      `\n\nCurrency direction is primarily a function of relative interest rates and growth expectations. The dollar index at ` +
      `${getQuote('DXY').price.toFixed(2)} is the cleanest single read on broad dollar conditions — a stronger dollar tightens global ` +
      `financial conditions and typically pressures emerging-market assets and commodities.` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'FX Pairs', symbols: ov.forex.map((q) => q.symbol) },
      { kind: 'links', title: 'Explore', links: [{ label: 'Open FX terminal', href: '/forex' }] },
    ],
  };
}

function handleCommodities(): AiResponse {
  const ov = marketOverview();
  return {
    intent: 'commodities-overview',
    content:
      `**Commodities**\n\n` +
      ov.commodities.map((q) => `· **${q.symbol}** — ${q.name}: ${formatPrice(q.price, 'USD')} (${formatPercent(q.changePercent)})`).join('\n') +
      `\n\nGold and crude typically respond to different drivers: gold to real interest rates and official-sector demand, crude to the balance ` +
      `between supply discipline and global industrial activity. Copper is often treated as a growth barometer given its role in construction and electrification.` +
      DISCLAIMER,
    attachments: [
      { kind: 'quote-table', title: 'Commodities', symbols: ov.commodities.map((q) => q.symbol) },
      { kind: 'links', title: 'Explore', links: [{ label: 'Open commodities terminal', href: '/commodities' }] },
    ],
  };
}

function handleCalendar(): AiResponse {
  const events = upcomingHighImpact(8);
  return {
    intent: 'economic-calendar',
    content:
      `**Upcoming high-impact events**\n\n` +
      events
        .map(
          (e) =>
            `· **${e.date} ${e.time}** — ${e.name} (${e.country})${e.forecast ? ` · forecast ${e.forecast}, previous ${e.previous}` : ''}`,
        )
        .join('\n') +
      `\n\nHigh-importance releases — policy decisions, inflation prints and employment data — are the events most likely to reprice the ` +
      `rates curve, and through it every other asset class. Positioning into these dates typically matters more than the headline number itself.` +
      DISCLAIMER,
    attachments: [{ kind: 'links', title: 'Full calendar', links: [{ label: 'Open economic calendar', href: '/calendar' }] }],
  };
}

/* ------------------------- Educational explainers -------------------------- */

const EXPLAINERS: Record<string, { title: string; body: string }> = {
  pe: {
    title: 'Price-to-Earnings (P/E) ratio',
    body:
      'The P/E ratio divides a company\'s share price by its earnings per share. It expresses how many years of current earnings an investor is paying for.\n\n' +
      '**Trailing P/E** uses the last twelve months of reported earnings. **Forward P/E** uses forecast earnings, so it embeds analyst assumptions.\n\n' +
      '**Interpretation.** A high multiple signals that the market expects earnings growth, or that earnings are temporarily depressed. A low multiple can signal value — or structural decline. The multiple is only meaningful relative to (a) the company\'s own history, (b) its direct peers, and (c) its growth rate. That last point is why the PEG ratio, which divides P/E by the growth rate, is often more informative.\n\n' +
      '**Limitations.** P/E is meaningless for loss-making companies, distorted by one-off items, and not comparable across sectors with different capital intensity. Banks, utilities and software businesses simply do not deserve the same multiple.',
  },
  rsi: {
    title: 'Relative Strength Index (RSI)',
    body:
      'RSI is a momentum oscillator that measures the speed and magnitude of recent price changes on a 0–100 scale, typically over 14 periods.\n\n' +
      '**Calculation.** It compares the average size of up-closes to the average size of down-closes: `RSI = 100 − 100 / (1 + average gain / average loss)`.\n\n' +
      '**Conventional reading.** Above 70 is considered overbought; below 30, oversold. In practice these are not reversal signals — in a strong trend RSI can remain overbought for weeks. The more reliable signals are **divergence** (price makes a new high, RSI does not) and **failure swings**.\n\n' +
      '**Practical use.** RSI works best as a confirmation tool alongside trend structure, not as a standalone trigger.',
  },
  macd: {
    title: 'MACD (Moving Average Convergence Divergence)',
    body:
      'MACD tracks the relationship between two exponential moving averages of price, usually the 12-period and 26-period EMAs.\n\n' +
      '**Components.** The **MACD line** is the 12-EMA minus the 26-EMA. The **signal line** is a 9-period EMA of the MACD line. The **histogram** is the difference between the two.\n\n' +
      '**Signals.** A bullish crossover occurs when the MACD line crosses above the signal line; bearish when it crosses below. The histogram flipping sign marks that moment. Zero-line crossings indicate a change in the underlying trend direction rather than just momentum.\n\n' +
      '**Caveat.** MACD is a lagging indicator built from moving averages. In sideways markets it produces frequent false crossovers, so it performs best in trending conditions.',
  },
  beta: {
    title: 'Beta',
    body:
      'Beta measures an asset\'s sensitivity to movements in the broader market. A beta of 1.0 means the asset has historically moved in line with the index; 1.5 implies moves roughly 50% larger; 0.6 implies dampened moves.\n\n' +
      '**Use.** Beta drives position sizing and portfolio-level market exposure. A portfolio beta of 1.3 implies that a 10% index decline would, on a linear approximation, translate to a 13% portfolio decline.\n\n' +
      '**Limitations.** Beta is backward-looking, unstable over time, and assumes a linear relationship that tends to break down precisely during market stress — when correlations converge towards one.',
  },
  sharpe: {
    title: 'Sharpe ratio',
    body:
      'The Sharpe ratio measures excess return per unit of total risk: `(portfolio return − risk-free rate) / standard deviation of returns`.\n\n' +
      '**Reading.** Below 1.0 is generally considered unremarkable, above 1.0 good, and above 2.0 excellent — though the number is highly sensitive to the measurement period.\n\n' +
      '**Limitation.** Standard deviation penalises upside volatility as heavily as downside volatility. The **Sortino ratio** addresses this by using only downside deviation in the denominator, which many practitioners consider a fairer measure for asymmetric return profiles.',
  },
  bollinger: {
    title: 'Bollinger Bands',
    body:
      'Bollinger Bands plot a moving average (typically 20-period) with upper and lower bands set two standard deviations away.\n\n' +
      '**Interpretation.** The bands widen when volatility rises and contract when it falls. A "squeeze" — unusually narrow bands — often precedes a significant directional move, though the bands themselves say nothing about which direction.\n\n' +
      '**Common misuse.** Price touching the upper band is not a sell signal. In a strong uptrend, price can ride the upper band for extended periods. The bands describe volatility, not direction.',
  },
  marketcap: {
    title: 'Market capitalisation',
    body:
      'Market capitalisation is the share price multiplied by shares outstanding — the equity value the market assigns to a company.\n\n' +
      '**Bands.** Mega-cap above $200bn, large-cap $10–200bn, mid-cap $2–10bn, small-cap $300m–2bn, micro-cap below that.\n\n' +
      '**Important distinction.** Market cap is not the price of acquiring the company. **Enterprise value** — market cap plus net debt — is the more complete measure, and is what valuation multiples such as EV/EBITDA are built on.',
  },
  volatility: {
    title: 'Volatility',
    body:
      'Volatility measures the dispersion of returns, usually expressed as an annualised standard deviation.\n\n' +
      '**Realised volatility** is calculated from historical price moves. **Implied volatility** is derived from option prices and reflects the market\'s forward expectation — the VIX is the best-known example.\n\n' +
      '**Use.** Volatility drives position sizing, option pricing and risk budgeting. It is not the same as risk: a permanently impaired business with a stable price is far riskier than a volatile but sound one.',
  },
};

function handleExplain(query: string): AiResponse {
  const q = query.toLowerCase();
  const key =
    /\bp\/?e\b|price.to.earnings|price earnings/.test(q) ? 'pe'
    : /\brsi\b|relative strength/.test(q) ? 'rsi'
    : /\bmacd\b|convergence diverg/.test(q) ? 'macd'
    : /\bbeta\b/.test(q) ? 'beta'
    : /\bsharpe\b|sortino/.test(q) ? 'sharpe'
    : /bollinger/.test(q) ? 'bollinger'
    : /market ?cap|capitalisation|capitalization/.test(q) ? 'marketcap'
    : /volatilit|\bvix\b/.test(q) ? 'volatility'
    : null;

  if (!key) {
    return {
      intent: 'explain',
      content:
        'I can explain P/E ratio, RSI, MACD, Bollinger Bands, beta, Sharpe ratio, market capitalisation and volatility. Which would you like?' +
        DISCLAIMER,
      attachments: [],
    };
  }

  const e = EXPLAINERS[key];
  return {
    intent: `explain-${key}`,
    content: `**${e.title}**\n\n${e.body}${DISCLAIMER}`,
    attachments: [],
  };
}

function handleReport(query: string, ctx: AiContext): AiResponse {
  const symbols = extractSymbols(query, 4);
  const target = symbols.length ? symbols : ctx.currentSymbol ? [ctx.currentSymbol] : ['AAPL'];
  const href = `/reports?type=company_analysis&symbols=${target.join(',')}`;

  return {
    intent: 'generate-report',
    content:
      `I can prepare a full research note covering ${target.join(', ')}. The generated document includes a cover page, executive summary, ` +
      `market overview, per-asset analysis with charts, financial statistics, technical analysis, a news summary, risk assessment, findings, ` +
      `conclusion and the platform disclaimer — exported as PDF or CSV.\n\n` +
      `Open the report generator with this configuration pre-loaded and press **Generate Report**.` +
      DISCLAIMER,
    attachments: [
      { kind: 'links', title: 'Generate', links: [{ label: `Build company analysis for ${target.join(', ')}`, href }] },
      { kind: 'quote-table', title: 'Selected Instruments', symbols: target },
    ],
  };
}

function handleBonds(): AiResponse {
  const yields = bondYields();
  const spread = yieldCurveSpread();
  return {
    intent: 'bonds',
    content:
      `**Sovereign yields**\n\n` +
      yields.map((b) => `· **${b.symbol}** ${b.name}: ${b.yield.toFixed(3)}% (${b.change >= 0 ? '+' : ''}${(b.change * 100).toFixed(1)} bps)`).join('\n') +
      `\n\nThe US 2s10s spread is **${spread} bps**. ${spread < 0 ? 'An inverted curve — short rates above long rates — has historically preceded economic slowdowns, though with long and variable lags.' : 'A positively-sloped curve is the normal condition and is consistent with expectations of growth and positive term premium.'} ` +
      `Sovereign yields set the discount rate for every other asset, which is why equity valuations are so sensitive to the long end.` +
      DISCLAIMER,
    attachments: [
      {
        kind: 'bar-chart',
        title: 'Yield Curve (%)',
        unit: '%',
        data: yields.filter((b) => b.country === 'US').map((b) => ({ label: b.maturity, value: b.yield })),
      },
    ],
  };
}

function handleWatchlist(_query: string, ctx: AiContext): AiResponse {
  const symbols = ctx.watchlistSymbols ?? [];
  if (!symbols.length) {
    return {
      intent: 'watchlist-review',
      content: 'Your watchlists are empty. Add instruments and I will review them for you.' + DISCLAIMER,
      attachments: [{ kind: 'links', title: 'Get started', links: [{ label: 'Open watchlists', href: '/watchlists' }] }],
    };
  }

  const quotes = symbols.map((s) => getQuote(s)).sort((a, b) => b.changePercent - a.changePercent);
  const up = quotes.filter((q) => q.changePercent > 0);
  const down = quotes.filter((q) => q.changePercent < 0);

  return {
    intent: 'watchlist-review',
    content:
      `**Watchlist review — ${symbols.length} instruments**\n\n` +
      `${up.length} are higher and ${down.length} lower on the session.\n\n` +
      `**Leaders**\n${quotes.slice(0, 4).map((q) => `· ${fmtQuoteLine(q)}`).join('\n')}\n\n` +
      `**Laggards**\n${quotes.slice(-4).reverse().map((q) => `· ${fmtQuoteLine(q)}`).join('\n')}\n\n` +
      `The dispersion between your best and worst performer today is ${(quotes[0].changePercent - quotes[quotes.length - 1].changePercent).toFixed(2)} percentage points, ` +
      `${quotes[0].changePercent - quotes[quotes.length - 1].changePercent > 5 ? 'which is wide — the list is not moving as a single factor.' : 'which is narrow — the names are largely moving together.'}` +
      DISCLAIMER,
    attachments: [{ kind: 'quote-table', title: 'Your Watchlist', symbols: quotes.map((q) => q.symbol) }],
  };
}

function handleMostActive(): AiResponse {
  const rows = mostActive({ limit: 8 });
  return {
    intent: 'most-active',
    content:
      `**Most active by traded value**\n\n` +
      rows.map((q, i) => `${i + 1}. ${fmtQuoteLine(q)} · turnover ${formatCompact(q.volume * q.price, 'USD')}`).join('\n') +
      `\n\nTurnover, rather than share count, is the better activity measure — it normalises for price level. Unusually high turnover alongside a large price move usually indicates institutional repositioning rather than retail flow.` +
      DISCLAIMER,
    attachments: [{ kind: 'quote-table', title: 'Most Active', symbols: rows.map((q) => q.symbol) }],
  };
}

function handleSentiment(): AiResponse {
  const g = sentimentGauge();
  return {
    intent: 'sentiment',
    content:
      `**Market sentiment: ${g.score}/100 — ${g.label}**\n\n` +
      `Previous close ${g.previousClose}, one week ago ${g.weekAgo}, one month ago ${g.monthAgo}.\n\n` +
      `**Components**\n${g.components.map((c) => `· **${c.name}** ${c.score}/100 — ${c.description}`).join('\n')}\n\n` +
      `Sentiment gauges are contrarian indicators at extremes and largely noise in the middle of the range. ` +
      `${g.score > 75 ? 'A reading this elevated indicates crowded positioning.' : g.score < 25 ? 'A reading this depressed indicates widespread risk aversion.' : 'The current reading offers no strong contrarian signal.'}` +
      DISCLAIMER,
    attachments: [
      {
        kind: 'bar-chart',
        title: 'Sentiment Components',
        data: g.components.map((c) => ({ label: c.name, value: c.score })),
      },
    ],
  };
}

function handleNewsForSymbol(query: string, ctx: AiContext): AiResponse {
  const symbol = extractSymbol(query) ?? ctx.currentSymbol;
  if (!symbol) return handleNewsSummary();
  const items = getNewsForSymbol(symbol, 5);
  if (!items.length) return handleNewsSummary();

  const pos = items.filter((a) => a.sentiment === 'positive').length;
  const neg = items.filter((a) => a.sentiment === 'negative').length;

  return {
    intent: 'symbol-news',
    content:
      `**News for ${symbol}**\n\n` +
      items.map((a, i) => `${i + 1}. **${a.headline}** — ${a.source} · *${a.sentiment}*\n   ${a.summary}`).join('\n\n') +
      `\n\nSentiment across these ${items.length} stories is ${pos} positive to ${neg} negative — ` +
      `${pos > neg ? 'a constructive tilt' : neg > pos ? 'a cautious tilt' : 'evenly balanced'}.` +
      DISCLAIMER,
    attachments: [{ kind: 'news-list', title: `${symbol} coverage`, ids: items.map((a) => a.id) }],
  };
}

function handleFallback(query: string, ctx: AiContext): AiResponse {
  // If the message names an instrument, treat it as an analysis request.
  const symbol = extractSymbol(query);
  if (symbol) return handleStockAnalysis(query, { ...ctx, currentSymbol: symbol });

  return {
    intent: 'fallback',
    content:
      `I did not recognise that request. Here is what I can do:\n\n` +
      `**Market**\n· "What are today's top gainers?" / "top losers"\n· "Summarise the current market"\n· "Show sector performance"\n· "What is market sentiment?"\n\n` +
      `**Instruments**\n· "Analyse NVDA" or "Explain RELIANCE performance"\n· "Compare AAPL and MSFT"\n· "Show me news for TCS"\n· "Stocks with high dividend yield"\n\n` +
      `**Portfolio**\n· "Analyse my portfolio"\n· "What are the major risks in my portfolio?"\n· "Review my watchlist"\n\n` +
      `**Learn**\n· "Explain P/E ratio" · "Explain RSI and MACD" · "What is beta?"\n\n` +
      `**Produce**\n· "Generate a company analysis report for MSFT"` +
      DISCLAIMER,
    attachments: [],
  };
}

/* -------------------------------------------------------------------------- */
/*                             Symbol extraction                               */
/* -------------------------------------------------------------------------- */

const STOP_WORDS = new Set([
  'THE', 'AND', 'FOR', 'WITH', 'WHAT', 'HOW', 'WHY', 'SHOW', 'ME', 'MY', 'IS', 'ARE',
  'OF', 'IN', 'ON', 'TO', 'A', 'AN', 'VS', 'VERSUS', 'COMPARE', 'ANALYSE', 'ANALYZE',
  'EXPLAIN', 'ABOUT', 'TODAY', 'NEWS', 'PRICE', 'STOCK', 'MARKET', 'BUY', 'SELL',
  'RSI', 'MACD', 'PE', 'ESG', 'AI', 'IT', 'CAN', 'YOU', 'DO', 'GET', 'TELL',
]);

/** All symbols mentioned in a message, in order of appearance. */
export function extractSymbols(query: string, max = 4): string[] {
  const found: string[] = [];
  const seen = new Set<string>();

  // Pass 1: exact ticker tokens.
  const tokens = query.toUpperCase().match(/[A-Z][A-Z0-9.&-]{1,12}/g) ?? [];
  for (const token of tokens) {
    if (STOP_WORDS.has(token)) continue;
    if (getAsset(token) && !seen.has(token)) {
      seen.add(token);
      found.push(token);
      if (found.length >= max) return found;
    }
  }

  // Pass 2: company names appearing verbatim in the message.
  const lower = query.toLowerCase();
  for (const asset of ASSETS) {
    if (found.length >= max) break;
    if (seen.has(asset.symbol)) continue;
    const shortName = asset.name.split(/[\s,]/)[0].toLowerCase();
    if (shortName.length >= 4 && lower.includes(shortName)) {
      seen.add(asset.symbol);
      found.push(asset.symbol);
    }
  }

  return found;
}

export function extractSymbol(query: string): string | null {
  const list = extractSymbols(query, 1);
  if (list.length) return list[0];
  const token = query.trim().split(/\s+/).pop();
  return token ? resolveSymbol(token) : null;
}

/* -------------------------------------------------------------------------- */
/*                              Intent registry                                */
/* -------------------------------------------------------------------------- */

const INTENTS: Intent[] = [
  { id: 'gainers', patterns: [/top gainer/i, /best perform/i, /biggest winner/i, /gainers?\b/i, /what.*(up|rising) today/i], handler: handleGainers },
  { id: 'losers', patterns: [/top loser/i, /worst perform/i, /biggest loser/i, /losers?\b/i, /what.*(down|falling) today/i], handler: handleLosers },
  { id: 'most-active', patterns: [/most active/i, /highest volume/i, /busiest/i, /most traded/i], handler: handleMostActive },
  { id: 'portfolio-risk', patterns: [/risk.*(portfolio|my (book|holdings))/i, /(portfolio|my).*(risk|exposure)/i, /how risky/i, /major risks/i], weight: 3, handler: handlePortfolioRisk },
  { id: 'portfolio', patterns: [/analys[ei].*(portfolio|my holdings)/i, /my portfolio/i, /portfolio (performance|summary|analysis|review)/i, /how.*(portfolio|holdings).*doing/i], weight: 2, handler: handlePortfolio },
  { id: 'watchlist', patterns: [/watch ?list/i, /my watch/i], handler: handleWatchlist },
  { id: 'compare', patterns: [/\bcompare\b/i, /\bvs\.?\b/i, /\bversus\b/i, /difference between/i], weight: 2, handler: handleCompare },
  { id: 'explain', patterns: [/\bexplain\b/i, /what is (a |an |the )?(p\/?e|rsi|macd|beta|sharpe|bollinger|market cap|volatility)/i, /how does .* work/i, /define\b/i], weight: 2, handler: handleExplain },
  { id: 'dividends', patterns: [/dividend/i, /\byield\b/i, /income stock/i], handler: handleDividends },
  { id: 'sectors', patterns: [/sector/i, /rotation/i, /which industr/i], handler: handleSectors },
  { id: 'crypto', patterns: [/crypto/i, /bitcoin/i, /digital asset/i, /\baltcoin/i, /dominance/i], handler: handleCrypto },
  { id: 'forex', patterns: [/forex/i, /\bfx\b/i, /currenc/i, /exchange rate/i, /dollar index/i], handler: handleForex },
  { id: 'commodities', patterns: [/commodit/i, /\bgold\b/i, /crude|\boil\b/i, /silver/i, /natural gas/i], handler: handleCommodities },
  { id: 'bonds', patterns: [/bond/i, /treasur/i, /yield curve/i, /\bgilt\b/i, /interest rate.*curve/i], handler: handleBonds },
  { id: 'calendar', patterns: [/economic calendar/i, /upcoming event/i, /what.*(this|next) week/i, /data release/i, /\bfomc\b/i], handler: handleCalendar },
  { id: 'sentiment', patterns: [/sentiment/i, /fear and greed/i, /fear.greed/i, /market mood/i], handler: handleSentiment },
  { id: 'symbol-news', patterns: [/news (on|about|for)/i, /headlines? (on|about|for)/i], weight: 2, handler: handleNewsForSymbol },
  { id: 'news', patterns: [/summar(is|iz)e.*news/i, /today'?s news/i, /financial news/i, /what.*happening/i, /\bnews\b/i], handler: handleNewsSummary },
  { id: 'report', patterns: [/generate.*report/i, /create.*report/i, /research (note|report)/i, /build.*analysis/i], weight: 3, handler: handleReport },
  { id: 'market-summary', patterns: [/summar(is|iz)e.*market/i, /market (summary|overview|update|recap)/i, /how.*market.*(doing|today)/i, /state of the market/i], weight: 2, handler: handleMarketSummary },
  { id: 'stock-analysis', patterns: [/analys[ei]\b/i, /analyz[e]\b/i, /performance of/i, /how is .* (doing|performing)/i, /tell me about/i, /outlook for/i], handler: handleStockAnalysis },
];

/**
 * Classify a message and produce a response. Scoring counts pattern hits and
 * applies per-intent weights, so a message like "what are the risks in my
 * portfolio" resolves to the risk handler rather than the generic one.
 */
export function askFinSphereAI(query: string, ctx: AiContext = {}): AiResponse {
  const trimmed = query.trim();
  if (!trimmed) return handleFallback(trimmed, ctx);

  let best: { intent: Intent; score: number } | null = null;
  for (const intent of INTENTS) {
    let score = 0;
    for (const pattern of intent.patterns) {
      if (pattern.test(trimmed)) score += 1;
    }
    if (score === 0) continue;
    score *= intent.weight ?? 1;
    if (!best || score > best.score) best = { intent, score };
  }

  if (!best) return handleFallback(trimmed, ctx);
  return best.intent.handler(trimmed, ctx);
}

/* -------------------------------------------------------------------------- */
/*                              Suggested prompts                              */
/* -------------------------------------------------------------------------- */

export interface SuggestedPrompt {
  label: string;
  prompt: string;
  group: 'Market' | 'Instruments' | 'Portfolio' | 'Learn' | 'Produce';
}

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  { label: "Today's top gainers", prompt: "What are today's top gainers?", group: 'Market' },
  { label: 'Summarise the market', prompt: 'Summarise the current market.', group: 'Market' },
  { label: 'Sector performance', prompt: 'Show me sector performance and rotation.', group: 'Market' },
  { label: 'Market sentiment', prompt: 'What is the current market sentiment?', group: 'Market' },
  { label: 'Top losers', prompt: "What are today's top losers?", group: 'Market' },
  { label: 'Explain a stock', prompt: "Explain NVDA's performance.", group: 'Instruments' },
  { label: 'Compare two companies', prompt: 'Compare AAPL and MSFT.', group: 'Instruments' },
  { label: 'High dividend yield', prompt: 'Show stocks with high dividend yield.', group: 'Instruments' },
  { label: 'Crypto overview', prompt: 'Give me a cryptocurrency market overview.', group: 'Instruments' },
  { label: 'Analyse my portfolio', prompt: 'Analyse my portfolio.', group: 'Portfolio' },
  { label: 'Portfolio risks', prompt: 'What are the major risks in my portfolio?', group: 'Portfolio' },
  { label: 'Review my watchlist', prompt: 'Review my watchlist.', group: 'Portfolio' },
  { label: 'Explain P/E ratio', prompt: 'Explain the P/E ratio.', group: 'Learn' },
  { label: 'Explain RSI and MACD', prompt: 'Explain RSI and MACD.', group: 'Learn' },
  { label: 'What is beta?', prompt: 'What is beta?', group: 'Learn' },
  { label: 'Summarise the news', prompt: "Summarise today's financial news.", group: 'Produce' },
  { label: 'Generate a report', prompt: 'Generate a company analysis report for MSFT.', group: 'Produce' },
  { label: 'Economic calendar', prompt: 'What economic events are coming up?', group: 'Produce' },
];
