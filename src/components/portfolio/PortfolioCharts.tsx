'use client';

/**
 * Portfolio visualisations built on Recharts.
 *
 * Kept separate from the page so the comparison tool and PDF preview can reuse
 * the same chart configuration and colour scale.
 */

import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AllocationSlice, PerformancePoint } from '@/types/app';
import { formatCompact, formatDateShort, formatPercent, formatPrice } from '@/lib/utils/format';

export const CHART_COLORS = [
  '#f5a623',
  '#38bdf8',
  '#22c55e',
  '#a78bfa',
  '#f472b6',
  '#fb923c',
  '#2dd4bf',
  '#facc15',
  '#94a3b8',
  '#e879f9',
];

const tooltipStyle = {
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border-strong)',
  borderRadius: 6,
  fontSize: 11,
  padding: '6px 9px',
  color: 'var(--text-primary)',
  boxShadow: 'var(--shadow-float)',
};

/* -------------------------------------------------------------------------- */
/*                              Performance chart                              */
/* -------------------------------------------------------------------------- */

export function PerformanceChart({
  data,
  benchmarkLabel,
  height = 260,
}: {
  data: PerformancePoint[];
  benchmarkLabel: string;
  height?: number;
}) {
  const last = data[data.length - 1];
  const outperforming = last ? last.portfolio >= last.benchmark : true;

  return (
    <div>
      {last && (
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-[var(--accent)]" />
            <span className="text-[var(--text-tertiary)]">Portfolio</span>
            <span className="num font-semibold text-[var(--text-primary)]">
              {formatPercent(last.portfolio - 100)}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-[#38bdf8]" />
            <span className="text-[var(--text-tertiary)]">{benchmarkLabel}</span>
            <span className="num font-semibold text-[var(--text-primary)]">
              {formatPercent(last.benchmark - 100)}
            </span>
          </span>
          <span className={outperforming ? 'text-up' : 'text-down'}>
            {outperforming ? 'Outperforming' : 'Underperforming'} by{' '}
            {Math.abs(last.portfolio - last.benchmark).toFixed(2)} pts
          </span>
        </div>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="pf-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
          <XAxis
            dataKey="t"
            tickFormatter={(t) => formatDateShort(t)}
            minTickGap={48}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={['dataMin - 4', 'dataMax + 4']}
            tickFormatter={(v: number) => v.toFixed(0)}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(t) => formatDateShort(t as number)}
            formatter={(value: number, name: string) => [
              `${value.toFixed(2)} (${formatPercent(value - 100)})`,
              name === 'portfolio' ? 'Portfolio' : benchmarkLabel,
            ]}
          />
          <Area
            type="monotone"
            dataKey="portfolio"
            stroke="var(--accent)"
            strokeWidth={1.8}
            fill="url(#pf-grad)"
            dot={false}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="benchmark"
            stroke="#38bdf8"
            strokeWidth={1.4}
            strokeDasharray="4 3"
            fill="transparent"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Allocation donut                               */
/* -------------------------------------------------------------------------- */

export function AllocationDonut({
  slices,
  currency,
  centerLabel,
  centerValue,
  height = 236,
}: {
  slices: AllocationSlice[];
  currency: string;
  centerLabel?: string;
  centerValue?: string;
  height?: number;
}) {
  const data = useMemo(
    () => slices.filter((s) => s.value > 0).map((s) => ({ name: s.label, value: s.value, percent: s.percent })),
    [slices],
  );

  if (!data.length) {
    return (
      <p className="py-10 text-center text-[12px] text-[var(--text-tertiary)]">
        No allocation to display.
      </p>
    );
  }

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="86%"
            paddingAngle={1.5}
            stroke="var(--bg-panel)"
            strokeWidth={2}
            isAnimationActive={false}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string, entry) => [
              `${formatPrice(value, currency)} (${(entry?.payload as { percent?: number })?.percent?.toFixed(1) ?? '0'}%)`,
              name,
            ]}
          />
        </PieChart>
      </ResponsiveContainer>

      {centerValue && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {centerLabel && <span className="label-xs">{centerLabel}</span>}
          <span className="num text-[15px] font-bold text-[var(--text-primary)]">{centerValue}</span>
        </div>
      )}

      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5">
        {data.slice(0, 8).map((d, i) => (
          <li key={d.name} className="flex items-center gap-1.5 text-[10.5px]">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate text-[var(--text-tertiary)]">{d.name}</span>
            <span className="num shrink-0 text-[var(--text-secondary)]">{d.percent.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Comparison charts                              */
/* -------------------------------------------------------------------------- */

export function ComparisonBarChart({
  data,
  unit,
  height = 240,
  compact,
}: {
  data: { name: string; value: number }[];
  unit?: string;
  height?: number;
  compact?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={52}
          tickFormatter={(v: number) => (compact ? formatCompact(v) : `${v.toFixed(0)}${unit ?? ''}`)}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: 'var(--bg-hover)' }}
          formatter={(v: number) => [compact ? formatCompact(v) : `${v.toFixed(2)}${unit ?? ''}`, 'Value']}
        />
        <Bar dataKey="value" radius={[3, 3, 0, 0]} isAnimationActive={false}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.value >= 0 ? CHART_COLORS[i % CHART_COLORS.length] : 'var(--down)'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ComparisonRadar({
  metrics,
  series,
  height = 300,
}: {
  metrics: string[];
  series: { name: string; values: number[] }[];
  height?: number;
}) {
  const data = metrics.map((m, i) => {
    const row: Record<string, string | number> = { metric: m };
    for (const s of series) row[s.name] = s.values[i];
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="var(--border-default)" />
        <PolarAngleAxis dataKey="metric" tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }} />
        <PolarRadiusAxis domain={[0, 100]} tick={{ fill: 'var(--text-tertiary)', fontSize: 9 }} axisLine={false} />
        {series.map((s, i) => (
          <Radar
            key={s.name}
            name={s.name}
            dataKey={s.name}
            stroke={CHART_COLORS[i % CHART_COLORS.length]}
            fill={CHART_COLORS[i % CHART_COLORS.length]}
            fillOpacity={0.14}
            strokeWidth={1.6}
            isAnimationActive={false}
          />
        ))}
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Tooltip contentStyle={tooltipStyle} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export function NormalisedLineChart({
  data,
  series,
  height = 320,
}: {
  data: Record<string, number>[];
  series: string[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="2 4" stroke="var(--border-subtle)" vertical={false} />
        <XAxis dataKey="t" tickFormatter={(t) => formatDateShort(t)} minTickGap={52} tickLine={false} axisLine={false} />
        <YAxis
          domain={['dataMin - 5', 'dataMax + 5']}
          tickFormatter={(v: number) => v.toFixed(0)}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(t) => formatDateShort(t as number)}
          formatter={(value: number, name: string) => [`${value.toFixed(2)} (${formatPercent(value - 100)})`, name]}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {series.map((s, i) => (
          <Area
            key={s}
            type="monotone"
            dataKey={s}
            name={s}
            stroke={CHART_COLORS[i % CHART_COLORS.length]}
            strokeWidth={1.6}
            fill="transparent"
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
