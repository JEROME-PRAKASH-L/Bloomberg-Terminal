/**
 * Report type labels, kept in a dependency-free module so pages can display
 * them without pulling the jsPDF bundle into their initial payload.
 */

import type { ReportType } from '@/types/app';

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  daily_market: 'Daily Market Report',
  weekly_market: 'Weekly Market Report',
  company_analysis: 'Company Analysis Report',
  portfolio_performance: 'Portfolio Performance Report',
  technical_analysis: 'Technical Analysis Report',
  economic_outlook: 'Economic Outlook Report',
  sector_analysis: 'Sector Analysis Report',
  asset_comparison: 'Asset Comparison Report',
  watchlist: 'Watchlist Report',
};
