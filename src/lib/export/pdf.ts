/**
 * Professional PDF report generation.
 *
 * Produces a genuine multi-section research document with a branded cover page,
 * running headers and footers, vector-drawn price charts, statistics tables and
 * a compliance disclaimer. Everything is drawn with jsPDF primitives, so the
 * output is fully vector — it stays crisp at any zoom and prints correctly.
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ReportConfig, PortfolioSummary } from '@/types/app';
import type { Candle } from '@/types/market';
import { getAsset } from '@/lib/market/universe';
import { getQuote, marketOverview, sectorPerformance, sentimentGauge, yieldCurveSpread } from '@/lib/market/quotes';
import { getSeries, performanceOver } from '@/lib/market/series';
import { technicalSnapshot } from '@/lib/market/indicators';
import { getFundamentals } from '@/lib/market/fundamentals';
import { getNewsForSymbol, getNewsPool, newsDigest } from '@/lib/market/news';
import { upcomingHighImpact } from '@/lib/market/calendar';
import {
  formatCompact,
  formatDate,
  formatNumber,
  formatPercent,
  formatPrice,
} from '@/lib/utils/format';
import { DISCLAIMER_TEXT } from '@/lib/constants';
import { REPORT_TYPE_LABELS } from './reportTypes';
import { buildExecutiveSummary } from './summary';

/* -------------------------------------------------------------------------- */
/*                                   Theme                                     */
/* -------------------------------------------------------------------------- */

const C = {
  ink: [17, 20, 26] as [number, number, number],
  body: [58, 63, 74] as [number, number, number],
  muted: [128, 134, 148] as [number, number, number],
  line: [214, 218, 226] as [number, number, number],
  panel: [246, 247, 250] as [number, number, number],
  gold: [200, 148, 26] as [number, number, number],
  goldSoft: [250, 243, 224] as [number, number, number],
  up: [16, 130, 74] as [number, number, number],
  down: [190, 42, 42] as [number, number, number],
  dark: [12, 14, 19] as [number, number, number],
};

const PAGE = { w: 210, h: 297, ml: 16, mr: 16, mt: 22, mb: 20 };
const CONTENT_W = PAGE.w - PAGE.ml - PAGE.mr;

interface Ctx {
  doc: jsPDF;
  y: number;
  page: number;
  title: string;
  sections: { name: string; page: number }[];
}

/* -------------------------------------------------------------------------- */
/*                              Layout primitives                              */
/* -------------------------------------------------------------------------- */

function newPage(ctx: Ctx): void {
  ctx.doc.addPage();
  ctx.page += 1;
  ctx.y = PAGE.mt;
  drawRunningHeader(ctx);
}

function ensure(ctx: Ctx, needed: number): void {
  if (ctx.y + needed > PAGE.h - PAGE.mb) newPage(ctx);
}

function drawRunningHeader(ctx: Ctx): void {
  const { doc } = ctx;
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.2);
  doc.line(PAGE.ml, 14, PAGE.w - PAGE.mr, 14);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...C.gold);
  doc.text('FINSPHERE PRO', PAGE.ml, 11);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...C.muted);
  doc.text(ctx.title.toUpperCase().slice(0, 62), PAGE.w - PAGE.mr, 11, { align: 'right' });
}

function drawFooters(doc: jsPDF, title: string): void {
  const total = doc.getNumberOfPages();
  for (let i = 2; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.2);
    doc.line(PAGE.ml, PAGE.h - 14, PAGE.w - PAGE.mr, PAGE.h - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...C.muted);
    doc.text('Simulated demo data — not for real trading', PAGE.ml, PAGE.h - 9.5);
    doc.text(`${title} · Page ${i} of ${total}`, PAGE.w - PAGE.mr, PAGE.h - 9.5, { align: 'right' });
  }
}

function h1(ctx: Ctx, text: string): void {
  ensure(ctx, 18);
  ctx.sections.push({ name: text, page: ctx.page });
  const { doc } = ctx;
  doc.setFillColor(...C.gold);
  doc.rect(PAGE.ml, ctx.y - 3.4, 2.4, 7.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...C.ink);
  doc.text(text, PAGE.ml + 5.5, ctx.y + 2.4);
  ctx.y += 11;
}

function h2(ctx: Ctx, text: string): void {
  ensure(ctx, 12);
  const { doc } = ctx;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...C.ink);
  doc.text(text, PAGE.ml, ctx.y);
  ctx.y += 5.6;
}

function paragraph(ctx: Ctx, text: string, opts: { size?: number; color?: [number, number, number] } = {}): void {
  const { doc } = ctx;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(opts.size ?? 9);
  doc.setTextColor(...(opts.color ?? C.body));
  const lines = doc.splitTextToSize(text, CONTENT_W) as string[];
  for (const line of lines) {
    ensure(ctx, 6);
    doc.text(line, PAGE.ml, ctx.y);
    ctx.y += 4.6;
  }
  ctx.y += 2.4;
}

function bullets(ctx: Ctx, items: string[]): void {
  const { doc } = ctx;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  for (const item of items) {
    const lines = doc.splitTextToSize(item, CONTENT_W - 6) as string[];
    ensure(ctx, lines.length * 4.6 + 2);
    doc.setFillColor(...C.gold);
    doc.circle(PAGE.ml + 1.4, ctx.y - 1.3, 0.85, 'F');
    doc.setTextColor(...C.body);
    lines.forEach((line, i) => {
      doc.text(line, PAGE.ml + 5.5, ctx.y + i * 4.6);
    });
    ctx.y += lines.length * 4.6 + 1.6;
  }
  ctx.y += 1.6;
}

function statGrid(ctx: Ctx, stats: { label: string; value: string; tone?: 'up' | 'down' }[]): void {
  const perRow = 4;
  const cellW = CONTENT_W / perRow;
  const cellH = 14;
  const rows = Math.ceil(stats.length / perRow);
  ensure(ctx, rows * cellH + 4);
  const { doc } = ctx;

  stats.forEach((s, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = PAGE.ml + col * cellW;
    const y = ctx.y + row * cellH;

    doc.setFillColor(...C.panel);
    doc.roundedRect(x + 0.8, y, cellW - 1.6, cellH - 2, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...C.muted);
    doc.text(s.label.toUpperCase(), x + 3.2, y + 4.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.4);
    doc.setTextColor(...(s.tone === 'up' ? C.up : s.tone === 'down' ? C.down : C.ink));
    doc.text(s.value, x + 3.2, y + 10);
  });

  ctx.y += rows * cellH + 4;
}

function table(
  ctx: Ctx,
  head: string[],
  body: (string | number)[][],
  opts: { align?: ('left' | 'right' | 'center')[] } = {},
): void {
  ensure(ctx, 24);
  autoTable(ctx.doc, {
    startY: ctx.y,
    head: [head],
    body: body.map((r) => r.map((c) => String(c))),
    theme: 'grid',
    margin: { left: PAGE.ml, right: PAGE.mr },
    styles: {
      font: 'helvetica',
      fontSize: 7.6,
      cellPadding: 1.9,
      lineColor: C.line,
      lineWidth: 0.12,
      textColor: C.body,
    },
    headStyles: {
      fillColor: C.dark,
      textColor: [244, 246, 250],
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: (opts.align ?? []).reduce<Record<number, { halign: 'left' | 'right' | 'center' }>>(
      (acc, a, i) => {
        acc[i] = { halign: a };
        return acc;
      },
      {},
    ),
    didDrawPage: () => {
      // autoTable may add pages; keep our page counter honest.
    },
  });
  const finalY = (ctx.doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
  ctx.page = ctx.doc.getNumberOfPages();
  ctx.y = (finalY ?? ctx.y) + 7;
}

/* -------------------------------------------------------------------------- */
/*                               Chart drawing                                 */
/* -------------------------------------------------------------------------- */

/** Vector line/area price chart with axis labels and a subtle grid. */
function priceChart(
  ctx: Ctx,
  candles: Candle[],
  opts: { title: string; currency: string; height?: number; type?: 'line' | 'area' | 'candlestick' },
): void {
  if (candles.length < 2) return;
  const height = opts.height ?? 52;
  ensure(ctx, height + 14);
  const { doc } = ctx;

  const x0 = PAGE.ml;
  const y0 = ctx.y;
  const w = CONTENT_W;
  const h = height;
  const padL = 18;
  const padB = 8;
  const padT = 8;

  doc.setFillColor(252, 252, 254);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.2);
  doc.roundedRect(x0, y0, w, h, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...C.ink);
  doc.text(opts.title, x0 + 3.5, y0 + 5.5);

  const highs = candles.map((c) => c.h);
  const lows = candles.map((c) => c.l);
  const max = Math.max(...highs);
  const min = Math.min(...lows);
  const range = max - min || 1;

  const plotX = x0 + padL;
  const plotY = y0 + padT;
  const plotW = w - padL - 6;
  const plotH = h - padT - padB;

  const sx = (i: number) => plotX + (i / (candles.length - 1)) * plotW;
  const sy = (v: number) => plotY + plotH - ((v - min) / range) * plotH;

  // Grid + y-axis labels
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  for (let g = 0; g <= 4; g++) {
    const v = min + (range * g) / 4;
    const y = sy(v);
    doc.setDrawColor(232, 235, 240);
    doc.setLineWidth(0.12);
    doc.line(plotX, y, plotX + plotW, y);
    doc.setTextColor(...C.muted);
    doc.text(compactAxis(v), x0 + 2.5, y + 1.4);
  }

  const rising = candles[candles.length - 1].c >= candles[0].c;
  const stroke = rising ? C.up : C.down;

  if (opts.type === 'candlestick' && candles.length <= 140) {
    const bw = Math.max(0.6, (plotW / candles.length) * 0.62);
    candles.forEach((c, i) => {
      const x = sx(i);
      const up = c.c >= c.o;
      const col = up ? C.up : C.down;
      doc.setDrawColor(...col);
      doc.setLineWidth(0.18);
      doc.line(x, sy(c.h), x, sy(c.l));
      const top = sy(Math.max(c.o, c.c));
      const bot = sy(Math.min(c.o, c.c));
      doc.setFillColor(...col);
      doc.rect(x - bw / 2, top, bw, Math.max(0.35, bot - top), 'F');
    });
  } else {
    if (opts.type === 'area') {
      doc.setFillColor(stroke[0], stroke[1], stroke[2]);
      const step = Math.max(1, Math.floor(candles.length / 220));
      for (let i = 0; i < candles.length - step; i += step) {
        const xa = sx(i);
        const xb = sx(Math.min(i + step, candles.length - 1));
        const ya = sy(candles[i].c);
        const yb = sy(candles[Math.min(i + step, candles.length - 1)].c);
        doc.setGState(new (doc as unknown as { GState: new (o: object) => object }).GState({ opacity: 0.1 }));
        doc.triangle(xa, ya, xb, yb, xa, plotY + plotH, 'F');
        doc.triangle(xb, yb, xb, plotY + plotH, xa, plotY + plotH, 'F');
        doc.setGState(new (doc as unknown as { GState: new (o: object) => object }).GState({ opacity: 1 }));
      }
    }
    doc.setDrawColor(...stroke);
    doc.setLineWidth(0.45);
    const step = Math.max(1, Math.floor(candles.length / 320));
    for (let i = step; i < candles.length; i += step) {
      doc.line(sx(i - step), sy(candles[i - step].c), sx(i), sy(candles[i].c));
    }
  }

  // x-axis end labels
  doc.setFontSize(6);
  doc.setTextColor(...C.muted);
  doc.text(formatDate(candles[0].t), plotX, y0 + h - 2.5);
  doc.text(formatDate(candles[candles.length - 1].t), plotX + plotW, y0 + h - 2.5, { align: 'right' });

  ctx.y += h + 6;

  function compactAxis(v: number): string {
    if (Math.abs(v) >= 1000) return v.toFixed(0);
    if (Math.abs(v) >= 1) return v.toFixed(1);
    return v.toFixed(3);
  }
}

/** Horizontal bar chart for allocation / performance breakdowns. */
function barChart(
  ctx: Ctx,
  data: { label: string; value: number }[],
  opts: { title: string; unit?: string; height?: number },
): void {
  if (!data.length) return;
  const rowH = 6;
  const h = Math.min(opts.height ?? 999, data.length * rowH + 14);
  ensure(ctx, h + 6);
  const { doc } = ctx;

  const x0 = PAGE.ml;
  const y0 = ctx.y;
  doc.setFillColor(252, 252, 254);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.2);
  doc.roundedRect(x0, y0, CONTENT_W, h, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...C.ink);
  doc.text(opts.title, x0 + 3.5, y0 + 5.5);

  const labelW = 42;
  const barX = x0 + labelW;
  const barW = CONTENT_W - labelW - 22;
  const maxAbs = Math.max(...data.map((d) => Math.abs(d.value)), 0.0001);
  const hasNegative = data.some((d) => d.value < 0);
  const zeroX = hasNegative ? barX + barW / 2 : barX;
  const scale = hasNegative ? barW / 2 / maxAbs : barW / maxAbs;

  data.forEach((d, i) => {
    const y = y0 + 10 + i * rowH;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...C.body);
    doc.text(d.label.slice(0, 26), x0 + 3.5, y + 2.6);

    const len = Math.abs(d.value) * scale;
    const col = d.value >= 0 ? C.up : C.down;
    doc.setFillColor(...col);
    if (d.value >= 0) doc.rect(zeroX, y, Math.max(0.4, len), 3.4, 'F');
    else doc.rect(zeroX - len, y, Math.max(0.4, len), 3.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...col);
    doc.text(
      `${d.value >= 0 ? '+' : ''}${d.value.toFixed(2)}${opts.unit ?? ''}`,
      x0 + CONTENT_W - 3,
      y + 2.6,
      { align: 'right' },
    );
  });

  ctx.y += h + 6;
}

/* -------------------------------------------------------------------------- */
/*                                Cover page                                   */
/* -------------------------------------------------------------------------- */

function coverPage(doc: jsPDF, config: ReportConfig, subtitle: string): void {
  doc.setFillColor(...C.dark);
  doc.rect(0, 0, PAGE.w, PAGE.h, 'F');

  // Accent band
  doc.setFillColor(...C.gold);
  doc.rect(0, 0, PAGE.w, 3, 'F');

  // Brand mark
  doc.setDrawColor(...C.gold);
  doc.setLineWidth(0.8);
  doc.circle(PAGE.ml + 7, 34, 7, 'S');
  doc.setFillColor(...C.gold);
  doc.circle(PAGE.ml + 7, 34, 2.6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(248, 250, 252);
  doc.text('FinSphere Pro', PAGE.ml + 19, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...C.gold);
  doc.text('GLOBAL MARKET INTELLIGENCE PLATFORM', PAGE.ml + 19, 38.5);

  // Title block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(255, 255, 255);
  const titleLines = doc.splitTextToSize(config.title, CONTENT_W) as string[];
  let ty = 108;
  for (const line of titleLines.slice(0, 4)) {
    doc.text(line, PAGE.ml, ty);
    ty += 13;
  }

  doc.setDrawColor(...C.gold);
  doc.setLineWidth(1.2);
  doc.line(PAGE.ml, ty + 3, PAGE.ml + 46, ty + 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(178, 184, 196);
  const subLines = doc.splitTextToSize(subtitle, CONTENT_W - 10) as string[];
  let sy = ty + 15;
  for (const line of subLines.slice(0, 4)) {
    doc.text(line, PAGE.ml, sy);
    sy += 6;
  }

  // Metadata block
  const metaY = 216;
  doc.setDrawColor(52, 58, 70);
  doc.setLineWidth(0.3);
  doc.line(PAGE.ml, metaY - 8, PAGE.w - PAGE.mr, metaY - 8);

  const meta: [string, string][] = [
    ['REPORT TYPE', REPORT_TYPE_LABELS[config.type] ?? config.type],
    ['PERIOD', `${formatDate(config.from)} — ${formatDate(config.to)}`],
    ['INSTRUMENTS', config.symbols.length ? config.symbols.join(', ').slice(0, 46) : 'Market-wide'],
    ['PREPARED BY', config.author],
    ['GENERATED', formatDate(new Date())],
    ['TIMEFRAME', config.timeframe],
  ];

  meta.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = PAGE.ml + col * (CONTENT_W / 2);
    const y = metaY + row * 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...C.gold);
    doc.text(label, x, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(236, 240, 246);
    doc.text(value, x, y + 5.6);
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.4);
  doc.setTextColor(120, 127, 141);
  const disc = doc.splitTextToSize(
    'Simulated demo data — not for real trading. This document is generated for demonstration and educational purposes.',
    CONTENT_W,
  ) as string[];
  disc.forEach((line, i) => doc.text(line, PAGE.ml, 282 + i * 3.6));
}

export { REPORT_TYPE_LABELS, buildExecutiveSummary };

/* -------------------------------------------------------------------------- */
/*                             Section generators                              */
/* -------------------------------------------------------------------------- */

function sectionMarketOverview(ctx: Ctx): void {
  const ov = marketOverview();
  const gauge = ov.sentiment;
  const curve = yieldCurveSpread();

  h1(ctx, 'Market Overview');
  paragraph(
    ctx,
    `Global benchmarks closed the session with the S&P 500 at ${formatNumber(getQuote('SPX').price)} ` +
      `(${formatPercent(getQuote('SPX').changePercent)}) and the NIFTY 50 at ${formatNumber(getQuote('NIFTY').price)} ` +
      `(${formatPercent(getQuote('NIFTY').changePercent)}). Market breadth registered ${ov.breadth.advancers} advancing issues against ` +
      `${ov.breadth.decliners} declining, an advance-decline ratio of ${ov.breadth.advanceDeclineRatio}. ` +
      `${ov.breadth.newHighs} instruments printed fresh 52-week highs while ${ov.breadth.newLows} touched new lows.`,
  );

  statGrid(ctx, [
    { label: 'S&P 500', value: formatNumber(getQuote('SPX').price), tone: getQuote('SPX').changePercent >= 0 ? 'up' : 'down' },
    { label: 'Nasdaq 100', value: formatNumber(getQuote('NDX').price), tone: getQuote('NDX').changePercent >= 0 ? 'up' : 'down' },
    { label: 'NIFTY 50', value: formatNumber(getQuote('NIFTY').price), tone: getQuote('NIFTY').changePercent >= 0 ? 'up' : 'down' },
    { label: 'US 10Y', value: `${getQuote('US10Y').price.toFixed(3)}%` },
    { label: 'Gold', value: formatPrice(getQuote('XAUUSD').price, 'USD') },
    { label: 'WTI Crude', value: formatPrice(getQuote('WTI').price, 'USD') },
    { label: 'Bitcoin', value: formatPrice(getQuote('BTC').price, 'USD') },
    { label: 'Sentiment', value: `${gauge.score} · ${gauge.label}`, tone: gauge.score >= 50 ? 'up' : 'down' },
  ]);

  h2(ctx, 'Major Indices');
  table(
    ctx,
    ['Index', 'Last', 'Change', 'Change %', 'Day High', 'Day Low'],
    ov.indices.map((q) => [
      q.symbol,
      formatNumber(q.price),
      formatNumber(q.change),
      formatPercent(q.changePercent),
      formatNumber(q.dayHigh),
      formatNumber(q.dayLow),
    ]),
    { align: ['left', 'right', 'right', 'right', 'right', 'right'] },
  );

  h2(ctx, 'Sector Performance');
  barChart(
    ctx,
    ov.sectors.map((s) => ({ label: s.sector, value: s.changePercent })),
    { title: 'Capitalisation-weighted sector returns', unit: '%' },
  );

  h2(ctx, 'Market Movers');
  table(
    ctx,
    ['Top Gainers', 'Chg %', 'Top Losers', 'Chg %', 'Most Active', 'Volume'],
    Array.from({ length: Math.min(6, ov.gainers.length) }, (_, i) => [
      ov.gainers[i]?.symbol ?? '',
      ov.gainers[i] ? formatPercent(ov.gainers[i].changePercent) : '',
      ov.losers[i]?.symbol ?? '',
      ov.losers[i] ? formatPercent(ov.losers[i].changePercent) : '',
      ov.mostActive[i]?.symbol ?? '',
      ov.mostActive[i] ? formatCompact(ov.mostActive[i].volume) : '',
    ]),
    { align: ['left', 'right', 'left', 'right', 'left', 'right'] },
  );

  paragraph(
    ctx,
    `The US 2s10s spread stands at ${curve} basis points. ` +
      `${curve < 0 ? 'The curve remains inverted, a configuration historically associated with late-cycle conditions.' : 'The curve is positively sloped, consistent with a normalising rate environment.'} ` +
      `Sovereign yields anchor the discount rate applied to every risk asset, which is why the long end matters so much to equity valuation.`,
  );
}

function sectionAssetAnalysis(ctx: Ctx, symbol: string, config: ReportConfig): void {
  const asset = getAsset(symbol);
  if (!asset) return;
  const q = getQuote(symbol);
  const f = getFundamentals(symbol);
  const series = getSeries(symbol, config.timeframe);
  const tech = technicalSnapshot(getSeries(symbol, '1Y'));

  h1(ctx, `${asset.name} (${symbol})`);
  paragraph(
    ctx,
    `${asset.description} The instrument is listed on ${asset.exchange} and classified within the ` +
      `${asset.sector} sector, ${asset.industry} industry.`,
  );

  statGrid(ctx, [
    { label: 'Last Price', value: formatPrice(q.price, asset.currency), tone: q.changePercent >= 0 ? 'up' : 'down' },
    { label: 'Day Change', value: formatPercent(q.changePercent), tone: q.changePercent >= 0 ? 'up' : 'down' },
    { label: 'Market Cap', value: formatCompact(q.marketCap, asset.currency) },
    { label: '52W High', value: formatPrice(q.weekHigh52, asset.currency) },
    { label: '52W Low', value: formatPrice(q.weekLow52, asset.currency) },
    { label: 'Volume', value: formatCompact(q.volume) },
    { label: 'P/E Ratio', value: asset.peRatio ? `${asset.peRatio.toFixed(1)}x` : 'n/m' },
    { label: 'Dividend Yield', value: `${asset.dividendYield.toFixed(2)}%` },
  ]);

  if (config.sections.charts) {
    const type = config.chartTypes.includes('candlestick')
      ? 'candlestick'
      : config.chartTypes.includes('area')
        ? 'area'
        : 'line';
    priceChart(ctx, series, {
      title: `${symbol} — ${config.timeframe} price history`,
      currency: asset.currency,
      type: type as 'line' | 'area' | 'candlestick',
      height: 56,
    });

    barChart(
      ctx,
      [
        { label: '1 Month', value: Number(performanceOver(symbol, '1M').toFixed(2)) },
        { label: '3 Months', value: Number(performanceOver(symbol, '3M').toFixed(2)) },
        { label: '6 Months', value: Number(performanceOver(symbol, '6M').toFixed(2)) },
        { label: 'Year to Date', value: Number(performanceOver(symbol, 'YTD').toFixed(2)) },
        { label: '1 Year', value: Number(performanceOver(symbol, '1Y').toFixed(2)) },
      ],
      { title: 'Trailing performance', unit: '%' },
    );
  }

  if (config.sections.financialStatistics) {
    h2(ctx, 'Key Statistics');
    table(
      ctx,
      ['Metric', 'Value', 'Metric', 'Value'],
      [
        ['Enterprise Value', formatCompact(f.keyStats.enterpriseValue, asset.currency), 'Profit Margin', `${f.keyStats.profitMargin.toFixed(2)}%`],
        ['Forward P/E', f.keyStats.forwardPE ? `${f.keyStats.forwardPE.toFixed(1)}x` : 'n/m', 'Operating Margin', `${f.keyStats.operatingMargin.toFixed(2)}%`],
        ['Price / Sales', f.keyStats.priceToSales ? `${f.keyStats.priceToSales.toFixed(2)}x` : 'n/m', 'Return on Equity', `${f.keyStats.returnOnEquity.toFixed(2)}%`],
        ['Price / Book', f.keyStats.priceToBook ? `${f.keyStats.priceToBook.toFixed(2)}x` : 'n/m', 'Return on Assets', `${f.keyStats.returnOnAssets.toFixed(2)}%`],
        ['EV / EBITDA', f.keyStats.evToEbitda ? `${f.keyStats.evToEbitda.toFixed(2)}x` : 'n/m', 'Revenue Growth', `${f.keyStats.revenueGrowth.toFixed(2)}%`],
        ['Debt / Equity', f.keyStats.debtToEquity.toFixed(2), 'Earnings Growth', `${f.keyStats.earningsGrowth.toFixed(2)}%`],
        ['Current Ratio', f.keyStats.currentRatio.toFixed(2), 'FCF Yield', `${f.keyStats.freeCashFlowYield.toFixed(2)}%`],
        ['Beta', asset.beta.toFixed(2), 'Payout Ratio', `${f.keyStats.payoutRatio.toFixed(1)}%`],
      ],
      { align: ['left', 'right', 'left', 'right'] },
    );

    h2(ctx, 'Income Statement');
    table(
      ctx,
      ['Period', 'Revenue', 'Gross Profit', 'Operating Income', 'Net Income', 'EPS'],
      f.income.map((r) => [
        r.period,
        formatCompact(r.revenue, asset.currency),
        formatCompact(r.grossProfit, asset.currency),
        formatCompact(r.operatingIncome, asset.currency),
        formatCompact(r.netIncome, asset.currency),
        r.eps.toFixed(2),
      ]),
      { align: ['left', 'right', 'right', 'right', 'right', 'right'] },
    );

    h2(ctx, 'Balance Sheet');
    table(
      ctx,
      ['Period', 'Total Assets', 'Total Liabilities', 'Equity', 'Cash', 'LT Debt'],
      f.balanceSheet.map((r) => [
        r.period,
        formatCompact(r.totalAssets, asset.currency),
        formatCompact(r.totalLiabilities, asset.currency),
        formatCompact(r.totalEquity, asset.currency),
        formatCompact(r.cashAndEquivalents, asset.currency),
        formatCompact(r.longTermDebt, asset.currency),
      ]),
      { align: ['left', 'right', 'right', 'right', 'right', 'right'] },
    );

    h2(ctx, 'Cash Flow');
    table(
      ctx,
      ['Period', 'Operating CF', 'Investing CF', 'Financing CF', 'Capex', 'Free Cash Flow'],
      f.cashFlow.map((r) => [
        r.period,
        formatCompact(r.operatingCashFlow, asset.currency),
        formatCompact(r.investingCashFlow, asset.currency),
        formatCompact(r.financingCashFlow, asset.currency),
        formatCompact(r.capex, asset.currency),
        formatCompact(r.freeCashFlow, asset.currency),
      ]),
      { align: ['left', 'right', 'right', 'right', 'right', 'right'] },
    );

    h2(ctx, 'Analyst Coverage');
    table(
      ctx,
      ['Consensus', 'Analysts', 'Strong Buy', 'Buy', 'Hold', 'Sell', 'Target (Mean)', 'Implied'],
      [
        [
          f.analystRating.consensus,
          f.analystRating.analystCount,
          f.analystRating.strongBuy,
          f.analystRating.buy,
          f.analystRating.hold,
          f.analystRating.sell + f.analystRating.strongSell,
          formatPrice(f.analystRating.targetMean, asset.currency),
          formatPercent(((f.analystRating.targetMean - q.price) / q.price) * 100),
        ],
      ],
      { align: ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right'] },
    );
  }

  if (config.sections.technicalAnalysis) {
    h2(ctx, 'Technical Analysis');
    table(
      ctx,
      ['Indicator', 'Value', 'Reading'],
      [
        ['RSI (14)', tech.rsi14.toFixed(1), tech.rsi14 > 70 ? 'Overbought' : tech.rsi14 < 30 ? 'Oversold' : 'Neutral'],
        ['MACD', tech.macd.toFixed(3), tech.macd > tech.macdSignal ? 'Bullish crossover' : 'Bearish crossover'],
        ['Signal Line', tech.macdSignal.toFixed(3), tech.macdHistogram > 0 ? 'Positive histogram' : 'Negative histogram'],
        ['SMA (20)', formatPrice(tech.sma20, asset.currency), q.price > tech.sma20 ? 'Price above' : 'Price below'],
        ['SMA (50)', formatPrice(tech.sma50, asset.currency), q.price > tech.sma50 ? 'Price above' : 'Price below'],
        ['SMA (200)', formatPrice(tech.sma200, asset.currency), q.price > tech.sma200 ? 'Price above' : 'Price below'],
        ['Bollinger Upper', formatPrice(tech.bollingerUpper, asset.currency), '2 standard deviations'],
        ['Bollinger Lower', formatPrice(tech.bollingerLower, asset.currency), '2 standard deviations'],
        ['ATR (14)', tech.atr14.toFixed(3), 'Average true range'],
        ['Aggregate Signal', String(tech.signalScore), tech.signal.replace('-', ' ').toUpperCase()],
      ],
      { align: ['left', 'right', 'left'] },
    );

    if (tech.support.length || tech.resistance.length) {
      bullets(ctx, [
        `Support levels: ${tech.support.length ? tech.support.map((s) => formatPrice(s, asset.currency)).join(', ') : 'none clearly defined in the sample window'}.`,
        `Resistance levels: ${tech.resistance.length ? tech.resistance.map((s) => formatPrice(s, asset.currency)).join(', ') : 'none clearly defined in the sample window'}.`,
      ]);
    }
  }

  if (config.sections.riskAnalysis) {
    h2(ctx, 'Risk Profile');
    statGrid(ctx, [
      { label: 'Overall Risk', value: `${f.risk.overall}/100`, tone: f.risk.overall > 60 ? 'down' : 'up' },
      { label: 'Volatility Risk', value: `${f.risk.volatilityRisk}/100` },
      { label: 'Valuation Risk', value: `${f.risk.valuationRisk}/100` },
      { label: 'Leverage Risk', value: `${f.risk.leverageRisk}/100` },
      { label: 'Max Drawdown', value: `${f.risk.maxDrawdown.toFixed(1)}%`, tone: 'down' },
      { label: 'Sharpe Ratio', value: f.risk.sharpeRatio.toFixed(2) },
      { label: 'Sortino Ratio', value: f.risk.sortinoRatio.toFixed(2) },
      { label: '1-Day VaR 95%', value: `${f.risk.var95.toFixed(2)}%`, tone: 'down' },
    ]);
    bullets(ctx, f.risk.notes);
  }

  if (config.sections.newsSummary) {
    const news = getNewsForSymbol(symbol, 5);
    if (news.length) {
      h2(ctx, 'Related News');
      table(
        ctx,
        ['Date', 'Headline', 'Source', 'Sentiment'],
        news.map((a) => [formatDate(a.publishedAt), a.headline.slice(0, 78), a.source, a.sentiment]),
        { align: ['left', 'left', 'left', 'left'] },
      );
    }
  }
}

function sectionPortfolio(ctx: Ctx, summary: PortfolioSummary): void {
  h1(ctx, 'Portfolio Performance');
  paragraph(
    ctx,
    `The ${summary.name} portfolio holds ${summary.holdings.length} positions with a total value of ` +
      `${formatPrice(summary.totalValue, summary.baseCurrency)}, of which ${formatPrice(summary.cash, summary.baseCurrency)} ` +
      `is held in cash. Invested capital of ${formatPrice(summary.totalInvested, summary.baseCurrency)} has produced total ` +
      `profit and loss of ${formatPrice(summary.totalPL, summary.baseCurrency)} (${formatPercent(summary.totalPLPercent)}).`,
  );

  statGrid(ctx, [
    { label: 'Total Value', value: formatPrice(summary.totalValue, summary.baseCurrency) },
    { label: 'Invested', value: formatPrice(summary.totalInvested, summary.baseCurrency) },
    { label: 'Day Change', value: formatPercent(summary.dayChangePercent), tone: summary.dayChange >= 0 ? 'up' : 'down' },
    { label: 'Total Return', value: formatPercent(summary.totalPLPercent), tone: summary.totalPL >= 0 ? 'up' : 'down' },
    { label: 'Unrealised P&L', value: formatPrice(summary.unrealizedPL, summary.baseCurrency), tone: summary.unrealizedPL >= 0 ? 'up' : 'down' },
    { label: 'Realised P&L', value: formatPrice(summary.realizedPL, summary.baseCurrency), tone: summary.realizedPL >= 0 ? 'up' : 'down' },
    { label: 'Dividend Income', value: formatPrice(summary.dividendIncome, summary.baseCurrency), tone: 'up' },
    { label: 'Risk Score', value: `${summary.riskScore}/100`, tone: summary.riskScore > 60 ? 'down' : 'up' },
  ]);

  h2(ctx, 'Holdings');
  table(
    ctx,
    ['Symbol', 'Qty', 'Avg Cost', 'Price', 'Market Value', 'Unrealised P&L', 'P&L %', 'Weight'],
    summary.holdings.map((h) => [
      h.symbol,
      formatNumber(h.quantity, h.quantity < 10 ? 4 : 0),
      formatPrice(h.avgCost, h.currency),
      formatPrice(h.price, h.currency),
      formatPrice(h.marketValue, h.currency),
      formatPrice(h.unrealizedPL, h.currency),
      formatPercent(h.unrealizedPLPercent),
      `${h.weight.toFixed(1)}%`,
    ]),
    { align: ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right'] },
  );

  h2(ctx, 'Allocation');
  barChart(ctx, summary.bySector.map((s) => ({ label: s.label, value: s.percent })), {
    title: 'Sector allocation',
    unit: '%',
  });
  barChart(ctx, summary.byCountry.map((s) => ({ label: s.label, value: s.percent })), {
    title: 'Geographic allocation',
    unit: '%',
  });

  h2(ctx, 'Risk Metrics');
  table(
    ctx,
    ['Metric', 'Value', 'Interpretation'],
    [
      ['Annualised Volatility', `${summary.volatility.toFixed(2)}%`, summary.volatility > 22 ? 'Above a typical diversified equity book' : 'Within a normal range'],
      ['Portfolio Beta', summary.beta.toFixed(2), summary.beta > 1.1 ? 'Amplifies market moves' : summary.beta < 0.9 ? 'Dampens market moves' : 'Tracks the market closely'],
      ['Sharpe Ratio', summary.sharpe.toFixed(2), summary.sharpe > 1 ? 'Attractive risk-adjusted return' : 'Modest risk-adjusted return'],
      ['Maximum Drawdown', `${summary.maxDrawdown.toFixed(2)}%`, 'Largest peak-to-trough decline over the sample'],
      ['Diversification Score', `${summary.diversification}/100`, summary.diversification > 60 ? 'Well diversified' : 'Concentrated'],
      ['Composite Risk Score', `${summary.riskScore}/100`, summary.riskScore > 60 ? 'Elevated' : 'Moderate'],
    ],
    { align: ['left', 'right', 'left'] },
  );
}

function sectionNews(ctx: Ctx): void {
  const pool = getNewsPool().slice(0, 12);
  h1(ctx, 'News Summary');
  paragraph(ctx, newsDigest(getNewsPool().slice(0, 40)));
  table(
    ctx,
    ['Date', 'Headline', 'Category', 'Sentiment'],
    pool.map((a) => [formatDate(a.publishedAt), a.headline.slice(0, 76), a.category, a.sentiment]),
    { align: ['left', 'left', 'left', 'left'] },
  );
}

function sectionEconomic(ctx: Ctx): void {
  h1(ctx, 'Economic Outlook');
  const events = upcomingHighImpact(12);
  const ov = marketOverview();

  paragraph(
    ctx,
    `Policy expectations continue to dominate cross-asset pricing. The composite sentiment gauge reads ` +
      `${ov.sentiment.score}/100 (${ov.sentiment.label}), and the US 2s10s spread stands at ${yieldCurveSpread()} basis points. ` +
      `The releases below carry the highest potential to reprice the rates curve over the coming weeks.`,
  );

  h2(ctx, 'Key Economic Indicators');
  table(
    ctx,
    ['Indicator', 'Country', 'Latest', 'Previous', 'Change', 'Updated'],
    ov.indicators.map((i) => [
      i.name,
      i.country,
      `${i.value}${i.unit === '%' ? '%' : ''}`,
      `${i.previous}${i.unit === '%' ? '%' : ''}`,
      `${i.change > 0 ? '+' : ''}${i.change}`,
      i.updated,
    ]),
    { align: ['left', 'left', 'right', 'right', 'right', 'left'] },
  );

  h2(ctx, 'Upcoming High-Impact Events');
  table(
    ctx,
    ['Date', 'Time', 'Country', 'Event', 'Forecast', 'Previous'],
    events.map((e) => [e.date, e.time, e.country, e.name.slice(0, 46), e.forecast ?? '—', e.previous ?? '—']),
    { align: ['left', 'left', 'left', 'left', 'right', 'right'] },
  );
}

function sectionSector(ctx: Ctx, sectorName?: string): void {
  h1(ctx, 'Sector Analysis');
  const sectors = sectorPerformance();
  const focus = sectorName ? sectors.find((s) => s.sector === sectorName) : sectors[0];

  paragraph(
    ctx,
    focus
      ? `The ${focus.sector} sector returned ${formatPercent(focus.changePercent)} on a capitalisation-weighted basis, with ` +
          `${focus.advancers} constituents advancing and ${focus.decliners} declining. Aggregate sector capitalisation across the ` +
          `tracked universe is ${formatCompact(focus.marketCap, 'USD')}. Leadership came from ${focus.leaders.join(', ')}, while ` +
          `${focus.laggards.join(', ')} lagged.`
      : 'Sector-level performance across the tracked universe is summarised below.',
  );

  barChart(ctx, sectors.map((s) => ({ label: s.sector, value: s.changePercent })), {
    title: 'Sector returns',
    unit: '%',
  });

  table(
    ctx,
    ['Sector', 'Change %', 'Advancers', 'Decliners', 'Market Cap', 'Leaders'],
    sectors.map((s) => [
      s.sector,
      formatPercent(s.changePercent),
      s.advancers,
      s.decliners,
      formatCompact(s.marketCap, 'USD'),
      s.leaders.join(', '),
    ]),
    { align: ['left', 'right', 'right', 'right', 'right', 'left'] },
  );
}

function sectionComparison(ctx: Ctx, symbols: string[]): void {
  h1(ctx, 'Asset Comparison');
  const rows = symbols.filter((s) => getAsset(s));
  if (!rows.length) return;

  table(
    ctx,
    ['Symbol', 'Price', 'Chg %', 'Mkt Cap', 'P/E', 'Div Yld', 'ROE', '1Y Perf', 'Rating'],
    rows.map((s) => {
      const a = getAsset(s)!;
      const q = getQuote(s);
      const f = getFundamentals(s);
      return [
        s,
        formatPrice(q.price, a.currency),
        formatPercent(q.changePercent),
        formatCompact(q.marketCap, a.currency),
        a.peRatio ? `${a.peRatio.toFixed(1)}x` : 'n/m',
        `${a.dividendYield.toFixed(2)}%`,
        `${f.keyStats.returnOnEquity.toFixed(1)}%`,
        formatPercent(performanceOver(s, '1Y')),
        f.analystRating.consensus,
      ];
    }),
    { align: ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'left'] },
  );

  barChart(
    ctx,
    rows.map((s) => ({ label: s, value: Number(performanceOver(s, '1Y').toFixed(2)) })),
    { title: '1-year total return', unit: '%' },
  );

  barChart(
    ctx,
    rows.map((s) => ({ label: s, value: Number(getFundamentals(s).keyStats.returnOnEquity.toFixed(2)) })),
    { title: 'Return on equity', unit: '%' },
  );
}

/* -------------------------------------------------------------------------- */
/*                             Executive summary                               */
/* -------------------------------------------------------------------------- */

function buildFindings(config: ReportConfig, portfolio?: PortfolioSummary | null): string[] {
  const ov = marketOverview();
  const findings: string[] = [];

  findings.push(
    `Breadth is ${ov.breadth.advanceDeclineRatio > 1.2 ? 'constructive' : ov.breadth.advanceDeclineRatio < 0.8 ? 'weak' : 'mixed'} with an advance-decline ratio of ${ov.breadth.advanceDeclineRatio}, and ${ov.breadth.newHighs} instruments at fresh 52-week highs versus ${ov.breadth.newLows} at new lows.`,
  );
  findings.push(
    `Sector dispersion between the strongest (${ov.sectors[0].sector}) and weakest (${ov.sectors[ov.sectors.length - 1].sector}) is ${(ov.sectors[0].changePercent - ov.sectors[ov.sectors.length - 1].changePercent).toFixed(2)} percentage points, indicating ${ov.sectors[0].changePercent - ov.sectors[ov.sectors.length - 1].changePercent > 2 ? 'meaningful rotation rather than a uniform market move' : 'a broadly uniform market move'}.`,
  );
  findings.push(
    `The 2s10s spread at ${yieldCurveSpread()} basis points ${yieldCurveSpread() < 0 ? 'remains inverted, keeping recession signalling live' : 'is positively sloped, consistent with normalisation'}.`,
  );

  for (const symbol of config.symbols.slice(0, 3)) {
    const asset = getAsset(symbol);
    if (!asset) continue;
    const tech = technicalSnapshot(getSeries(symbol, '1Y'));
    const f = getFundamentals(symbol);
    findings.push(
      `${symbol} carries a technical score of ${tech.signalScore} (${tech.signal.replace('-', ' ')}) with RSI at ${tech.rsi14.toFixed(1)}; the street consensus is ${f.analystRating.consensus} with a mean target of ${formatPrice(f.analystRating.targetMean, asset.currency)}.`,
    );
  }

  if (portfolio && portfolio.holdings.length) {
    findings.push(
      `The portfolio's five largest positions represent ${portfolio.holdings.slice(0, 5).reduce((s, h) => s + h.weight, 0).toFixed(1)}% of invested value, with a diversification score of ${portfolio.diversification} of 100.`,
    );
  }

  return findings;
}

/* -------------------------------------------------------------------------- */
/*                              Public generator                               */
/* -------------------------------------------------------------------------- */

export interface GenerateOptions {
  config: ReportConfig;
  portfolio?: PortfolioSummary | null;
  watchlistSymbols?: string[];
}

/** Build the report and return the jsPDF document plus a page count. */
export function generateReport({ config, portfolio, watchlistSymbols }: GenerateOptions): {
  doc: jsPDF;
  pageCount: number;
} {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const subtitle =
    config.notes?.trim() ||
    `${REPORT_TYPE_LABELS[config.type] ?? 'Research Report'} prepared on the FinSphere Pro terminal. ` +
      `Simulated market data, generated ${formatDate(new Date())}.`;

  if (config.sections.coverPage) {
    coverPage(doc, config, subtitle);
    doc.addPage();
  }

  const ctx: Ctx = {
    doc,
    y: PAGE.mt,
    page: doc.getNumberOfPages(),
    title: config.title,
    sections: [],
  };
  drawRunningHeader(ctx);

  if (config.sections.executiveSummary) {
    h1(ctx, 'Executive Summary');
    paragraph(ctx, buildExecutiveSummary(config, portfolio));
  }

  if (config.sections.marketOverview) sectionMarketOverview(ctx);

  const symbols =
    config.symbols.length > 0
      ? config.symbols
      : config.type === 'watchlist'
        ? (watchlistSymbols ?? []).slice(0, 8)
        : [];

  if (config.type === 'asset_comparison' && symbols.length >= 2) {
    sectionComparison(ctx, symbols);
  }

  if (config.sections.assetAnalysis) {
    for (const symbol of symbols.slice(0, 8)) sectionAssetAnalysis(ctx, symbol, config);
  }

  if (config.type === 'portfolio_performance' && portfolio) sectionPortfolio(ctx, portfolio);
  if (config.type === 'sector_analysis') sectionSector(ctx, config.sector);
  if (config.type === 'economic_outlook') sectionEconomic(ctx);
  if (config.sections.newsSummary && config.type !== 'company_analysis') sectionNews(ctx);

  if (config.sections.findings) {
    h1(ctx, 'Findings');
    bullets(ctx, buildFindings(config, portfolio));
  }

  if (config.sections.conclusion) {
    h1(ctx, 'Conclusion');
    const ov = marketOverview();
    paragraph(
      ctx,
      `The market environment described in this report is characterised by ` +
        `${ov.sentiment.label.toLowerCase()} sentiment and ${ov.breadth.advanceDeclineRatio > 1 ? 'positive' : 'negative'} breadth. ` +
        `${config.symbols.length ? `The instruments analysed show varying technical and fundamental positioning, and position sizing should reflect that dispersion.` : ''} ` +
        `Investors should weigh the observations above against their own objectives, time horizon and risk tolerance. ` +
        `Nothing in this document constitutes a recommendation to buy or sell any instrument.`,
    );
  }

  if (config.sections.disclaimer) {
    h1(ctx, 'Disclaimer');
    paragraph(ctx, DISCLAIMER_TEXT, { size: 8, color: C.muted });
    paragraph(
      ctx,
      'All market data presented in this document is simulated and generated by the FinSphere Pro demonstration engine. ' +
        'Prices, fundamentals, news and economic figures do not represent actual market conditions and must not be used for ' +
        'trading, valuation, accounting or regulatory purposes.',
      { size: 8, color: C.muted },
    );
  }

  drawFooters(doc, config.title);
  return { doc, pageCount: doc.getNumberOfPages() };
}

/** Generate and immediately download the report. */
export function downloadReport(options: GenerateOptions): { pageCount: number; sizeKb: number } {
  const { doc, pageCount } = generateReport(options);
  const blob = doc.output('blob') as Blob;
  const filename = `finsphere-${options.config.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)}-${new Date().toISOString().slice(0, 10)}.pdf`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { pageCount, sizeKb: Math.round(blob.size / 1024) };
}

/** Open the browser print dialog with the generated report. */
export function printReport(options: GenerateOptions): void {
  const { doc } = generateReport(options);
  doc.autoPrint();
  const url = doc.output('bloburl') as unknown as string;
  window.open(url, '_blank');
}

/** Produce a data URL — used by "share" and "email" actions. */
export function reportDataUrl(options: GenerateOptions): string {
  const { doc } = generateReport(options);
  return doc.output('datauristring');
}
