/**
 * Executive summary composition.
 *
 * Lives outside the PDF module so the report configuration screen can preview
 * the summary without loading the (large) jsPDF dependency.
 */

import type { PortfolioSummary, ReportConfig } from '@/types/app';
import { getAsset } from '@/lib/market/universe';
import { getQuote, marketOverview } from '@/lib/market/quotes';
import { getSeries } from '@/lib/market/series';
import { technicalSnapshot } from '@/lib/market/indicators';
import { formatDate, formatPercent, formatPrice } from '@/lib/utils/format';

export function buildExecutiveSummary(
  config: ReportConfig,
  portfolio?: PortfolioSummary | null,
): string {
  const ov = marketOverview();
  const parts: string[] = [];

  parts.push(
    `This report covers the period ${formatDate(config.from)} to ${formatDate(config.to)} and was prepared using the FinSphere Pro ` +
      `market intelligence platform. All figures are derived from simulated market data.`,
  );

  parts.push(
    `Across the tracked universe, ${ov.breadth.advancers} instruments advanced against ${ov.breadth.decliners} declining. ` +
      `The composite sentiment gauge reads ${ov.sentiment.score} of 100 (${ov.sentiment.label}). Leadership came from ` +
      `${ov.sectors[0].sector} (${formatPercent(ov.sectors[0].changePercent)}), while ${ov.sectors[ov.sectors.length - 1].sector} ` +
      `lagged at ${formatPercent(ov.sectors[ov.sectors.length - 1].changePercent)}.`,
  );

  if (config.symbols.length) {
    const lines = config.symbols
      .filter((s) => getAsset(s))
      .slice(0, 4)
      .map((s) => {
        const q = getQuote(s);
        const tech = technicalSnapshot(getSeries(s, '1Y'));
        return `${s} at ${formatPrice(q.price, q.currency)} (${formatPercent(q.changePercent)}), technical stance ${tech.signal.replace('-', ' ')}`;
      });
    if (lines.length) parts.push(`Instruments in scope: ${lines.join('; ')}.`);
  }

  if (portfolio && config.type === 'portfolio_performance') {
    parts.push(
      `The portfolio under review holds ${portfolio.holdings.length} positions valued at ` +
        `${formatPrice(portfolio.totalValue, portfolio.baseCurrency)}, with total return of ${formatPercent(portfolio.totalPLPercent)} ` +
        `and a composite risk score of ${portfolio.riskScore} of 100.`,
    );
  }

  return parts.join(' ');
}
