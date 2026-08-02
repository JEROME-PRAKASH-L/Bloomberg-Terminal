'use client';

import { useId, useMemo } from 'react';
import type { Candle } from '@/types/market';
import { cn } from '@/lib/utils/cn';

/**
 * Minimal inline trend line used in tables, watchlists and widget rows.
 * Renders as pure SVG with no interaction cost, so hundreds can coexist.
 */
export function Sparkline({
  data,
  width = 68,
  height = 20,
  className,
  strokeWidth = 1.2,
  fill = true,
  color,
}: {
  data: number[] | Candle[];
  width?: number;
  height?: number;
  className?: string;
  strokeWidth?: number;
  fill?: boolean;
  color?: string;
}) {
  const id = useId();

  const values = useMemo(
    () =>
      (data as (number | Candle)[]).map((d) => (typeof d === 'number' ? d : d.c)),
    [data],
  );

  const { path, area, rising } = useMemo(() => {
    if (values.length < 2) return { path: '', area: '', rising: true };
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const pad = 1.5;
    const h = height - pad * 2;

    const pts = values.map((v, i) => {
      const px = (i / (values.length - 1)) * width;
      const py = pad + h - ((v - min) / range) * h;
      return `${px.toFixed(2)},${py.toFixed(2)}`;
    });

    const d = `M${pts.join(' L')}`;
    return {
      path: d,
      area: `${d} L${width},${height} L0,${height} Z`,
      rising: values[values.length - 1] >= values[0],
    };
  }, [values, width, height]);

  if (!path) return <span className={cn('inline-block', className)} style={{ width, height }} />;

  const stroke = color ?? (rising ? 'var(--up)' : 'var(--down)');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn('overflow-visible', className)}
      aria-hidden
      preserveAspectRatio="none"
    >
      {fill && (
        <>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.26" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#spark-${id})`} />
        </>
      )}
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Horizontal proportion bar — advancers vs decliners, allocation splits. */
export function RatioBar({
  segments,
  height = 6,
  className,
  rounded = true,
}: {
  segments: { value: number; color: string; label?: string }[];
  height?: number;
  className?: string;
  rounded?: boolean;
}) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0) || 1;
  return (
    <div
      className={cn('flex w-full overflow-hidden', rounded && 'rounded-full', className)}
      style={{ height }}
      role="img"
      aria-label={segments.map((s) => `${s.label ?? ''} ${s.value}`).join(', ')}
    >
      {segments.map((s, i) => (
        <div
          key={i}
          style={{ width: `${(Math.max(0, s.value) / total) * 100}%`, background: s.color }}
          title={s.label ? `${s.label}: ${s.value}` : undefined}
          className="transition-all duration-500"
        />
      ))}
    </div>
  );
}

/** Radial gauge used by the sentiment widget. */
export function GaugeArc({
  value,
  size = 132,
  strokeWidth = 10,
  label,
  sublabel,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2;
  // 240° sweep starting at 150°
  const startAngle = 150;
  const sweep = 240;
  const endAngle = startAngle + (sweep * clamped) / 100;

  const polar = (angle: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const arc = (from: number, to: number) => {
    const a = polar(from);
    const b = polar(to);
    const large = to - from > 180 ? 1 : 0;
    return `M${a.x.toFixed(2)},${a.y.toFixed(2)} A${radius},${radius} 0 ${large} 1 ${b.x.toFixed(2)},${b.y.toFixed(2)}`;
  };

  const color =
    clamped < 25 ? 'var(--down)' : clamped < 45 ? '#f59e0b' : clamped < 56 ? 'var(--flat)' : clamped < 76 ? '#84cc16' : 'var(--up)';

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size * 0.78 }}>
      <svg width={size} height={size} className="absolute top-0" aria-hidden>
        <path d={arc(startAngle, startAngle + sweep)} fill="none" stroke="var(--border-default)" strokeWidth={strokeWidth} strokeLinecap="round" />
        <path
          d={arc(startAngle, endAngle)}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 600ms ease' }}
        />
      </svg>
      <div className="relative flex flex-col items-center pt-4">
        <span className="num text-2xl font-bold leading-none" style={{ color }}>
          {Math.round(clamped)}
        </span>
        {label && <span className="mt-1 text-[11px] font-semibold" style={{ color }}>{label}</span>}
        {sublabel && <span className="mt-0.5 text-[10px] text-[var(--text-tertiary)]">{sublabel}</span>}
      </div>
    </div>
  );
}
