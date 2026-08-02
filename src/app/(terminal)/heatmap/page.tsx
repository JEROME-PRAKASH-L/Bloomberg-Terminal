'use client';

/**
 * Market heat map.
 *
 * A squarified treemap grouped by sector: box area is proportional to market
 * capitalisation, colour to performance over the selected timeframe. Layout is
 * computed here rather than delegated to a chart library so sector grouping and
 * label legibility can be tuned properly.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Grid3x3, Info } from 'lucide-react';
import type { AssetType, CountryCode, HeatmapNode, Sector } from '@/types/market';
import { heatmapNodes } from '@/lib/market/quotes';
import { SECTORS, COUNTRY_FLAGS, COUNTRY_NAMES } from '@/lib/market/universe';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Tabs } from '@/components/ui/Tabs';
import { FilterSelect } from '@/components/ui/Dropdown';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatPercent, formatPrice } from '@/lib/utils/format';

type Timeframe = '1D' | '1W' | '1M' | '3M' | 'YTD' | '1Y';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Squarified treemap layout (Bruls, Huizing & van Wijk). Produces boxes whose
 * aspect ratios stay close to 1, which is what makes labels readable.
 */
function squarify(values: number[], rect: Rect): Rect[] {
  const total = values.reduce((s, v) => s + v, 0);
  if (total <= 0) return values.map(() => ({ x: rect.x, y: rect.y, w: 0, h: 0 }));

  const area = rect.w * rect.h;
  const scaled = values.map((v) => (v / total) * area);
  const result: Rect[] = new Array(values.length);

  let start = 0;
  let free: Rect = { ...rect };

  while (start < scaled.length) {
    const horizontal = free.w >= free.h;
    const side = horizontal ? free.h : free.w;

    let end = start;
    let rowSum = 0;
    let bestRatio = Infinity;

    while (end < scaled.length) {
      const nextSum = rowSum + scaled[end];
      const thickness = nextSum / side;
      let worst = 0;
      for (let i = start; i <= end; i++) {
        const len = scaled[i] / thickness;
        worst = Math.max(worst, Math.max(thickness / len, len / thickness));
      }
      if (worst > bestRatio && end > start) break;
      bestRatio = worst;
      rowSum = nextSum;
      end += 1;
    }

    const thickness = rowSum / side;
    let offset = 0;
    for (let i = start; i < end; i++) {
      const len = scaled[i] / thickness;
      result[i] = horizontal
        ? { x: free.x, y: free.y + offset, w: thickness, h: len }
        : { x: free.x + offset, y: free.y, w: len, h: thickness };
      offset += len;
    }

    if (horizontal) {
      free = { x: free.x + thickness, y: free.y, w: Math.max(0, free.w - thickness), h: free.h };
    } else {
      free = { x: free.x, y: free.y + thickness, w: free.w, h: Math.max(0, free.h - thickness) };
    }

    start = end;
    bestRatio = Infinity;
  }

  return result;
}

function heatColour(change: number): string {
  const intensity = Math.min(1, Math.abs(change) / 3.5);
  if (change > 0.05) return `color-mix(in srgb, var(--up) ${16 + intensity * 66}%, var(--bg-panel-2))`;
  if (change < -0.05) return `color-mix(in srgb, var(--down) ${16 + intensity * 66}%, var(--bg-panel-2))`;
  return 'var(--bg-elevated)';
}

export default function HeatmapPage() {
  const [timeframe, setTimeframe] = useState<Timeframe>('1D');
  const [country, setCountry] = useState<string>('');
  const [sector, setSector] = useState<string>('');
  const [assetType, setAssetType] = useState<string>('stock');
  const [minCap, setMinCap] = useState<string>('');
  const [hovered, setHovered] = useState<HeatmapNode | null>(null);

  const nodes = useMemo(
    () =>
      heatmapNodes({
        timeframe,
        country: (country || undefined) as CountryCode | undefined,
        sector: (sector || undefined) as Sector | undefined,
        types: [assetType as AssetType],
        minMarketCap: minCap ? Number(minCap) : undefined,
      }),
    [timeframe, country, sector, assetType, minCap],
  );

  const groups = useMemo(() => {
    const map = new Map<string, HeatmapNode[]>();
    for (const n of nodes) {
      const list = map.get(n.sector) ?? [];
      list.push(n);
      map.set(n.sector, list);
    }
    return [...map.entries()]
      .map(([name, items]) => ({
        name,
        items: items.sort((a, b) => b.marketCap - a.marketCap),
        cap: items.reduce((s, i) => s + i.marketCap, 0),
        change:
          items.reduce((s, i) => s + i.changePercent * i.marketCap, 0) /
          Math.max(1, items.reduce((s, i) => s + i.marketCap, 0)),
      }))
      .sort((a, b) => b.cap - a.cap);
  }, [nodes]);

  const stats = useMemo(() => {
    const up = nodes.filter((n) => n.changePercent > 0).length;
    const down = nodes.filter((n) => n.changePercent < 0).length;
    const totalCap = nodes.reduce((s, n) => s + n.marketCap, 0);
    const weighted = totalCap
      ? nodes.reduce((s, n) => s + n.changePercent * n.marketCap, 0) / totalCap
      : 0;
    return { up, down, unchanged: nodes.length - up - down, totalCap, weighted };
  }, [nodes]);

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Market Heat Map"
        description="Companies grouped by sector. Box area scales with market capitalisation; colour reflects performance over the selected period."
        actions={
          <Tabs
            variant="segmented"
            size="sm"
            layoutId="heatmap-tf"
            active={timeframe}
            onChange={(v) => setTimeframe(v as Timeframe)}
            items={(['1D', '1W', '1M', '3M', 'YTD', '1Y'] as Timeframe[]).map((t) => ({ id: t, label: t }))}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Market"
            value={assetType}
            onChange={setAssetType}
            options={[
              { value: 'stock', label: 'Equities' },
              { value: 'etf', label: 'ETFs' },
              { value: 'crypto', label: 'Crypto' },
            ]}
          />
          <FilterSelect
            label="Country"
            value={country}
            onChange={setCountry}
            allowEmpty
            emptyLabel="All"
            options={[
              { value: 'US', label: COUNTRY_NAMES.US },
              { value: 'IN', label: COUNTRY_NAMES.IN },
            ]}
          />
          <FilterSelect
            label="Sector"
            value={sector}
            onChange={setSector}
            allowEmpty
            emptyLabel="All"
            options={SECTORS.map((s) => ({ value: s, label: s }))}
          />
          <FilterSelect
            label="Min cap"
            value={minCap}
            onChange={setMinCap}
            allowEmpty
            emptyLabel="Any"
            options={[
              { value: '200000000000', label: '> $200B' },
              { value: '50000000000', label: '> $50B' },
              { value: '10000000000', label: '> $10B' },
            ]}
          />

          <div className="ml-auto flex items-center gap-3 text-[11px]">
            <span className="text-up">{stats.up} up</span>
            <span className="text-down">{stats.down} down</span>
            <span className="text-[var(--text-tertiary)]">
              Weighted{' '}
              <span className={cn('num font-semibold', stats.weighted >= 0 ? 'text-up' : 'text-down')}>
                {formatPercent(stats.weighted)}
              </span>
            </span>
          </div>
        </div>
      </PageHeader>

      <div className="space-y-3 p-3 sm:p-4">
        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-3 py-2">
          <span className="flex items-center gap-2 text-[11px] text-[var(--text-tertiary)]">
            <Info className="h-3 w-3" aria-hidden />
            {nodes.length} instruments · total capitalisation {formatCompact(stats.totalCap, 'USD')}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-[var(--text-tertiary)]">-3%</span>
            {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
              <span key={v} className="h-3.5 w-6 rounded-sm" style={{ background: heatColour(v) }} aria-hidden />
            ))}
            <span className="text-[10px] text-[var(--text-tertiary)]">+3%</span>
          </div>
        </div>

        {!groups.length ? (
          <Panel>
            <p className="py-12 text-center text-[12px] text-[var(--text-tertiary)]">
              No instruments match the current filters.
            </p>
          </Panel>
        ) : (
          <div className="space-y-3">
            {groups.map((group) => (
              <SectorTreemap key={group.name} group={group} onHover={setHovered} />
            ))}
          </div>
        )}

        {/* Hover detail */}
        {hovered && (
          <div className="fixed bottom-10 left-1/2 z-40 -translate-x-1/2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 shadow-[var(--shadow-float)]">
            <div className="flex items-center gap-4">
              <div>
                <p className="text-[13px] font-bold text-[var(--text-primary)]">{hovered.symbol}</p>
                <p className="max-w-[200px] truncate text-[10.5px] text-[var(--text-tertiary)]">{hovered.name}</p>
              </div>
              <div className="text-right">
                <p className="num text-[13px] font-semibold">{formatPrice(hovered.price, 'USD')}</p>
                <p className={cn('num text-[11px] font-semibold', hovered.changePercent >= 0 ? 'text-up' : 'text-down')}>
                  {formatPercent(hovered.changePercent)}
                </p>
              </div>
              <div className="text-right text-[10.5px] text-[var(--text-tertiary)]">
                <p>Cap {formatCompact(hovered.marketCap, 'USD')}</p>
                <p>Vol {formatCompact(hovered.volume)}</p>
              </div>
              <Badge tone="outline">{hovered.sector}</Badge>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function SectorTreemap({
  group,
  onHover,
}: {
  group: { name: string; items: HeatmapNode[]; cap: number; change: number };
  onHover: (node: HeatmapNode | null) => void;
}) {
  // Height scales with the sector's share so large sectors get more room.
  const items = group.items.slice(0, 28);
  const height = Math.max(150, Math.min(340, 110 + items.length * 12));
  const layout = useMemo(
    () => squarify(items.map((i) => Math.max(1, i.marketCap)), { x: 0, y: 0, w: 100, h: 100 }),
    [items],
  );

  return (
    <Panel
      title={group.name}
      subtitle={`${group.items.length} instruments · ${formatCompact(group.cap, 'USD')}`}
      icon={<Grid3x3 className="h-3.5 w-3.5" />}
      actions={
        <span className={cn('num text-[12px] font-semibold', group.change >= 0 ? 'text-up' : 'text-down')}>
          {formatPercent(group.change)}
        </span>
      }
      bodyClassName="p-1.5"
    >
      <div className="relative w-full" style={{ height }}>
        {items.map((node, i) => {
          const r = layout[i];
          if (!r || r.w <= 0 || r.h <= 0) return null;
          const showLabel = r.w > 6 && r.h > 9;
          const showChange = r.w > 8 && r.h > 15;
          return (
            <Link
              key={node.symbol}
              href={`/markets/${node.symbol}`}
              onMouseEnter={() => onHover(node)}
              onMouseLeave={() => onHover(null)}
              className="absolute flex flex-col items-center justify-center overflow-hidden rounded-[2px] transition-all duration-150 hover:z-10 hover:ring-2 hover:ring-[var(--accent)]"
              style={{
                left: `${r.x}%`,
                top: `${r.y}%`,
                width: `calc(${r.w}% - 2px)`,
                height: `calc(${r.h}% - 2px)`,
                background: heatColour(node.changePercent),
              }}
              title={`${node.name} · ${formatPrice(node.price, 'USD')} · ${formatPercent(node.changePercent)} · cap ${formatCompact(node.marketCap, 'USD')} · vol ${formatCompact(node.volume)}`}
            >
              {showLabel && (
                <span className="truncate px-0.5 text-[10px] font-bold leading-tight text-white/95">
                  {node.symbol}
                </span>
              )}
              {showChange && (
                <span className="num truncate px-0.5 text-[9px] leading-tight text-white/85">
                  {formatPercent(node.changePercent)}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </Panel>
  );
}
