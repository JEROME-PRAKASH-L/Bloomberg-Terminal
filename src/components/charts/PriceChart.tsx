'use client';

/**
 * The primary price chart.
 *
 * A hand-built SVG renderer rather than a charting library, because a real
 * terminal needs candlesticks, overlays, an indicator sub-pane, a crosshair
 * that reports OHLCV, zoom-by-drag and pan — all sharing one coordinate system
 * and one hover state. Composing that out of a generic library ends up larger
 * and slower than drawing it directly.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Crosshair as CrosshairIcon, RotateCcw } from 'lucide-react';
import type { Candle, ChartType, TechnicalSnapshot } from '@/types/market';
import { bollinger, ema, macd, rsi, sma } from '@/lib/market/indicators';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatDate, formatDateShort, formatTime } from '@/lib/utils/format';
import { Button } from '@/components/ui/Button';

export interface IndicatorConfig {
  sma20: boolean;
  sma50: boolean;
  sma200: boolean;
  ema12: boolean;
  ema26: boolean;
  bollinger: boolean;
  volume: boolean;
  rsi: boolean;
  macd: boolean;
  supportResistance: boolean;
}

export const DEFAULT_INDICATORS: IndicatorConfig = {
  sma20: false,
  sma50: true,
  sma200: true,
  ema12: false,
  ema26: false,
  bollinger: false,
  volume: true,
  rsi: false,
  macd: false,
  supportResistance: false,
};

export interface ComparisonSeries {
  symbol: string;
  candles: Candle[];
  color: string;
}

interface Props {
  candles: Candle[];
  type?: ChartType;
  indicators?: Partial<IndicatorConfig>;
  height?: number;
  currency?: string;
  symbol?: string;
  intraday?: boolean;
  /** Normalised overlay series for multi-asset comparison. */
  comparisons?: ComparisonSeries[];
  technical?: TechnicalSnapshot | null;
  className?: string;
  showToolbar?: boolean;
  onFullscreenChange?: (v: boolean) => void;
}

const COLORS = {
  up: 'var(--up)',
  down: 'var(--down)',
  grid: 'var(--border-subtle)',
  axis: 'var(--text-tertiary)',
  accent: 'var(--accent)',
  sma20: '#38bdf8',
  sma50: '#f5a623',
  sma200: '#a78bfa',
  ema12: '#34d399',
  ema26: '#f472b6',
  band: 'rgba(120,140,190,0.55)',
};

const PAD = { top: 12, right: 58, bottom: 22, left: 8 };

export function PriceChart({
  candles,
  type = 'area',
  indicators,
  height = 360,
  currency = 'USD',
  symbol,
  intraday = false,
  comparisons = [],
  technical,
  className,
  showToolbar = true,
  onFullscreenChange,
}: Props) {
  const cfg: IndicatorConfig = { ...DEFAULT_INDICATORS, ...indicators };
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [width, setWidth] = useState(900);
  const [hover, setHover] = useState<number | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState<{ start: number; end: number } | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);

  /* --------------------------- responsive width ------------------------- */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setWidth(Math.max(320, w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    onFullscreenChange?.(fullscreen);
    if (!fullscreen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setFullscreen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [fullscreen, onFullscreenChange]);

  /* ------------------------------ slicing -------------------------------- */
  const visible = useMemo(() => {
    if (!zoom) return candles;
    return candles.slice(zoom.start, zoom.end + 1);
  }, [candles, zoom]);

  /* ------------------------------ geometry ------------------------------- */
  const chartH = fullscreen ? Math.max(420, window.innerHeight - 220) : height;
  const subPaneH = (cfg.rsi ? 62 : 0) + (cfg.macd ? 62 : 0);
  const volumeH = cfg.volume ? Math.round(chartH * 0.16) : 0;
  const priceH = Math.max(120, chartH - volumeH - subPaneH - PAD.top - PAD.bottom);
  const plotW = Math.max(10, width - PAD.left - PAD.right);

  const closes = useMemo(() => visible.map((c) => c.c), [visible]);

  const overlays = useMemo(() => {
    const all = candles.map((c) => c.c);
    const offset = zoom ? zoom.start : 0;
    const slice = (arr: (number | null)[]) => arr.slice(offset, offset + visible.length);
    return {
      sma20: cfg.sma20 ? slice(sma(all, 20)) : null,
      sma50: cfg.sma50 ? slice(sma(all, 50)) : null,
      sma200: cfg.sma200 ? slice(sma(all, 200)) : null,
      ema12: cfg.ema12 ? slice(ema(all, 12)) : null,
      ema26: cfg.ema26 ? slice(ema(all, 26)) : null,
      boll: cfg.bollinger
        ? (() => {
            const b = bollinger(all, 20, 2);
            return { upper: slice(b.upper), middle: slice(b.middle), lower: slice(b.lower) };
          })()
        : null,
      rsi: cfg.rsi ? slice(rsi(all, 14)) : null,
      macd: cfg.macd
        ? (() => {
            const m = macd(all);
            return { macd: slice(m.macd), signal: slice(m.signal), histogram: slice(m.histogram) };
          })()
        : null,
    };
  }, [candles, visible.length, zoom, cfg.sma20, cfg.sma50, cfg.sma200, cfg.ema12, cfg.ema26, cfg.bollinger, cfg.rsi, cfg.macd]);

  const priceDomain = useMemo(() => {
    let min = Math.min(...visible.map((c) => c.l));
    let max = Math.max(...visible.map((c) => c.h));
    const extras: (number | null)[] = [];
    if (overlays.boll) extras.push(...overlays.boll.upper, ...overlays.boll.lower);
    for (const v of extras) {
      if (v == null) continue;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    if (cfg.supportResistance && technical) {
      for (const lv of [...technical.support, ...technical.resistance]) {
        min = Math.min(min, lv);
        max = Math.max(max, lv);
      }
    }
    const pad = (max - min) * 0.06 || max * 0.02 || 1;
    return { min: min - pad, max: max + pad };
  }, [visible, overlays.boll, cfg.supportResistance, technical]);

  const maxVolume = useMemo(() => Math.max(...visible.map((c) => c.v), 1), [visible]);

  const x = useCallback(
    (i: number) => PAD.left + (visible.length <= 1 ? plotW / 2 : (i / (visible.length - 1)) * plotW),
    [visible.length, plotW],
  );
  const y = useCallback(
    (v: number) => {
      const { min, max } = priceDomain;
      const r = max - min || 1;
      return PAD.top + priceH - ((v - min) / r) * priceH;
    },
    [priceDomain, priceH],
  );

  const volY = useCallback(
    (v: number) => PAD.top + priceH + volumeH - (v / maxVolume) * (volumeH - 4),
    [priceH, volumeH, maxVolume],
  );

  /* ------------------------------- paths --------------------------------- */
  const linePath = useMemo(() => {
    if (!visible.length) return '';
    return visible.map((c, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)},${y(c.c).toFixed(2)}`).join(' ');
  }, [visible, x, y]);

  const areaPath = useMemo(() => {
    if (!visible.length) return '';
    const base = PAD.top + priceH;
    return `${linePath} L${x(visible.length - 1).toFixed(2)},${base} L${x(0).toFixed(2)},${base} Z`;
  }, [linePath, visible.length, x, priceH]);

  const overlayPath = useCallback(
    (values: (number | null)[] | null) => {
      if (!values) return '';
      let d = '';
      let started = false;
      values.forEach((v, i) => {
        if (v == null) {
          started = false;
          return;
        }
        d += `${started ? 'L' : 'M'}${x(i).toFixed(2)},${y(v).toFixed(2)} `;
        started = true;
      });
      return d.trim();
    },
    [x, y],
  );

  const rising = visible.length > 1 && visible[visible.length - 1].c >= visible[0].c;
  const strokeColor = comparisons.length ? COLORS.accent : rising ? COLORS.up : COLORS.down;
  const gradientId = `grad-${symbol ?? 'series'}-${rising ? 'up' : 'down'}`;

  /* ------------------------- comparison overlays ------------------------- */
  const comparisonPaths = useMemo(() => {
    if (!comparisons.length || !visible.length) return [];
    const baseFirst = visible[0].c;
    return comparisons.map((series) => {
      const sliced = series.candles.slice(-visible.length);
      if (sliced.length < 2) return { symbol: series.symbol, color: series.color, d: '' };
      const first = sliced[0].c;
      const d = sliced
        .map((c, i) => {
          const normalised = (c.c / first) * baseFirst;
          return `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)},${y(normalised).toFixed(2)}`;
        })
        .join(' ');
      return { symbol: series.symbol, color: series.color, d };
    });
  }, [comparisons, visible, x, y]);

  /* ------------------------------ crosshair ------------------------------ */
  const indexFromEvent = useCallback(
    (clientX: number): number | null => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect || !visible.length) return null;
      const rel = clientX - rect.left - PAD.left;
      const idx = Math.round((rel / plotW) * (visible.length - 1));
      return Math.max(0, Math.min(visible.length - 1, idx));
    },
    [plotW, visible.length],
  );

  const handleMove = useCallback(
    (e: React.MouseEvent) => {
      const idx = indexFromEvent(e.clientX);
      setHover(idx);
      if (drag && idx != null) setDrag({ ...drag, to: idx });
    },
    [indexFromEvent, drag],
  );

  const handleDown = useCallback(
    (e: React.MouseEvent) => {
      const idx = indexFromEvent(e.clientX);
      if (idx != null) setDrag({ from: idx, to: idx });
    },
    [indexFromEvent],
  );

  const handleUp = useCallback(() => {
    if (drag && Math.abs(drag.to - drag.from) > 3) {
      const offset = zoom ? zoom.start : 0;
      const a = offset + Math.min(drag.from, drag.to);
      const b = offset + Math.max(drag.from, drag.to);
      setZoom({ start: a, end: b });
    }
    setDrag(null);
  }, [drag, zoom]);

  const hovered = hover != null ? visible[hover] : null;

  /* --------------------------- axis tick values -------------------------- */
  const yTicks = useMemo(() => {
    const { min, max } = priceDomain;
    const count = 5;
    return Array.from({ length: count + 1 }, (_, i) => min + ((max - min) * i) / count);
  }, [priceDomain]);

  const xTicks = useMemo(() => {
    if (visible.length < 2) return [];
    const count = Math.min(7, Math.max(2, Math.floor(plotW / 110)));
    return Array.from({ length: count }, (_, i) => Math.round((i / (count - 1)) * (visible.length - 1)));
  }, [visible.length, plotW]);

  const decimals = priceDomain.max >= 1000 ? 0 : priceDomain.max >= 10 ? 2 : 4;

  const chart = (
    <div ref={wrapRef} className={cn('relative w-full select-none', className)}>
      {showToolbar && (
        <div className="absolute right-1.5 top-1.5 z-20 flex items-center gap-1">
          {zoom && (
            <Button
              size="icon-sm"
              variant="subtle"
              onClick={() => setZoom(null)}
              aria-label="Reset zoom"
              title="Reset zoom"
            >
              <RotateCcw className="h-3 w-3" aria-hidden />
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="subtle"
            onClick={() => setFullscreen((v) => !v)}
            aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
            title={fullscreen ? 'Exit full screen (Esc)' : 'Full screen'}
          >
            {fullscreen ? <Minimize2 className="h-3 w-3" aria-hidden /> : <Maximize2 className="h-3 w-3" aria-hidden />}
          </Button>
        </div>
      )}

      {/* OHLC readout */}
      {hovered && (
        <div className="pointer-events-none absolute left-2 top-1.5 z-20 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]/95 px-2 py-1 text-[10.5px] shadow-[var(--shadow-float)]">
          <span className="num text-[var(--text-tertiary)]">
            {intraday ? `${formatDateShort(hovered.t)} ${formatTime(hovered.t)}` : formatDate(hovered.t)}
          </span>
          <span className="num">
            <span className="text-[var(--text-tertiary)]">O</span> {hovered.o.toFixed(decimals)}
          </span>
          <span className="num">
            <span className="text-[var(--text-tertiary)]">H</span> {hovered.h.toFixed(decimals)}
          </span>
          <span className="num">
            <span className="text-[var(--text-tertiary)]">L</span> {hovered.l.toFixed(decimals)}
          </span>
          <span className={cn('num font-semibold', hovered.c >= hovered.o ? 'text-up' : 'text-down')}>
            <span className="text-[var(--text-tertiary)]">C</span> {hovered.c.toFixed(decimals)}
          </span>
          <span className="num text-[var(--text-tertiary)]">V {formatCompact(hovered.v)}</span>
        </div>
      )}

      <svg
        ref={svgRef}
        width="100%"
        height={chartH}
        viewBox={`0 0 ${width} ${chartH}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${symbol ?? 'Price'} chart`}
        className="block cursor-crosshair"
        onMouseMove={handleMove}
        onMouseLeave={() => {
          setHover(null);
          setDrag(null);
        }}
        onMouseDown={handleDown}
        onMouseUp={handleUp}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid + price axis */}
        {yTicks.map((v, i) => (
          <g key={`yt-${i}`}>
            <line
              x1={PAD.left}
              x2={PAD.left + plotW}
              y1={y(v)}
              y2={y(v)}
              stroke={COLORS.grid}
              strokeWidth={1}
              strokeDasharray={i === 0 || i === yTicks.length - 1 ? undefined : '2 4'}
            />
            <text
              x={PAD.left + plotW + 6}
              y={y(v) + 3}
              fill={COLORS.axis}
              fontSize={9.5}
              fontFamily="var(--font-mono)"
            >
              {v.toFixed(decimals)}
            </text>
          </g>
        ))}

        {/* Vertical grid + date axis */}
        {xTicks.map((idx) => (
          <g key={`xt-${idx}`}>
            <line
              x1={x(idx)}
              x2={x(idx)}
              y1={PAD.top}
              y2={PAD.top + priceH + volumeH}
              stroke={COLORS.grid}
              strokeWidth={1}
              strokeDasharray="2 4"
            />
            <text
              x={x(idx)}
              y={chartH - 6}
              fill={COLORS.axis}
              fontSize={9.5}
              textAnchor="middle"
              fontFamily="var(--font-mono)"
            >
              {intraday ? formatTime(visible[idx].t) : formatDateShort(visible[idx].t)}
            </text>
          </g>
        ))}

        {/* Bollinger band fill */}
        {overlays.boll && (
          <>
            <path
              d={`${overlayPath(overlays.boll.upper)} L${x(visible.length - 1)},${y(
                overlays.boll.lower[visible.length - 1] ?? priceDomain.min,
              )} ${overlays.boll.lower
                .map((v, i) => (v == null ? '' : `L${x(visible.length - 1 - i)},${y(overlays.boll!.lower[visible.length - 1 - i] ?? 0)}`))
                .reverse()
                .join(' ')} Z`}
              fill="rgba(120,140,190,0.07)"
              stroke="none"
            />
            <path d={overlayPath(overlays.boll.upper)} fill="none" stroke={COLORS.band} strokeWidth={1} strokeDasharray="3 3" />
            <path d={overlayPath(overlays.boll.middle)} fill="none" stroke={COLORS.band} strokeWidth={1} opacity={0.65} />
            <path d={overlayPath(overlays.boll.lower)} fill="none" stroke={COLORS.band} strokeWidth={1} strokeDasharray="3 3" />
          </>
        )}

        {/* Support / resistance */}
        {cfg.supportResistance && technical && (
          <>
            {technical.support.map((lv, i) => (
              <g key={`sup-${i}`}>
                <line x1={PAD.left} x2={PAD.left + plotW} y1={y(lv)} y2={y(lv)} stroke={COLORS.up} strokeWidth={1} strokeDasharray="5 4" opacity={0.6} />
                <text x={PAD.left + 4} y={y(lv) - 3} fill={COLORS.up} fontSize={8.5} fontFamily="var(--font-mono)">
                  S {lv.toFixed(decimals)}
                </text>
              </g>
            ))}
            {technical.resistance.map((lv, i) => (
              <g key={`res-${i}`}>
                <line x1={PAD.left} x2={PAD.left + plotW} y1={y(lv)} y2={y(lv)} stroke={COLORS.down} strokeWidth={1} strokeDasharray="5 4" opacity={0.6} />
                <text x={PAD.left + 4} y={y(lv) - 3} fill={COLORS.down} fontSize={8.5} fontFamily="var(--font-mono)">
                  R {lv.toFixed(decimals)}
                </text>
              </g>
            ))}
          </>
        )}

        {/* Price series */}
        {type === 'candlestick' ? (
          visible.map((c, i) => {
            const up = c.c >= c.o;
            const col = up ? COLORS.up : COLORS.down;
            const bw = Math.max(1.2, Math.min(9, (plotW / visible.length) * 0.66));
            const top = y(Math.max(c.o, c.c));
            const bot = y(Math.min(c.o, c.c));
            return (
              <g key={`c-${i}`}>
                <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth={1} />
                <rect
                  x={x(i) - bw / 2}
                  y={top}
                  width={bw}
                  height={Math.max(1, bot - top)}
                  fill={col}
                  opacity={up ? 0.92 : 1}
                />
              </g>
            );
          })
        ) : type === 'bar' ? (
          visible.map((c, i) => {
            const up = c.c >= c.o;
            const col = up ? COLORS.up : COLORS.down;
            const tickW = Math.max(1.5, Math.min(5, (plotW / visible.length) * 0.4));
            return (
              <g key={`b-${i}`}>
                <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth={1.1} />
                <line x1={x(i) - tickW} x2={x(i)} y1={y(c.o)} y2={y(c.o)} stroke={col} strokeWidth={1.1} />
                <line x1={x(i)} x2={x(i) + tickW} y1={y(c.c)} y2={y(c.c)} stroke={col} strokeWidth={1.1} />
              </g>
            );
          })
        ) : (
          <>
            {type === 'area' && <path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />}
            <path d={linePath} fill="none" stroke={strokeColor} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
          </>
        )}

        {/* Comparison overlays */}
        {comparisonPaths.map((c) => (
          <path key={c.symbol} d={c.d} fill="none" stroke={c.color} strokeWidth={1.4} opacity={0.9} strokeDasharray="4 2" />
        ))}

        {/* Moving averages */}
        {overlays.sma20 && <path d={overlayPath(overlays.sma20)} fill="none" stroke={COLORS.sma20} strokeWidth={1.1} />}
        {overlays.sma50 && <path d={overlayPath(overlays.sma50)} fill="none" stroke={COLORS.sma50} strokeWidth={1.1} />}
        {overlays.sma200 && <path d={overlayPath(overlays.sma200)} fill="none" stroke={COLORS.sma200} strokeWidth={1.1} />}
        {overlays.ema12 && <path d={overlayPath(overlays.ema12)} fill="none" stroke={COLORS.ema12} strokeWidth={1} strokeDasharray="4 2" />}
        {overlays.ema26 && <path d={overlayPath(overlays.ema26)} fill="none" stroke={COLORS.ema26} strokeWidth={1} strokeDasharray="4 2" />}

        {/* Volume */}
        {cfg.volume && (
          <g>
            <line
              x1={PAD.left}
              x2={PAD.left + plotW}
              y1={PAD.top + priceH + volumeH}
              y2={PAD.top + priceH + volumeH}
              stroke={COLORS.grid}
            />
            {visible.map((c, i) => {
              const bw = Math.max(1, Math.min(9, (plotW / visible.length) * 0.66));
              const top = volY(c.v);
              return (
                <rect
                  key={`v-${i}`}
                  x={x(i) - bw / 2}
                  y={top}
                  width={bw}
                  height={Math.max(0.6, PAD.top + priceH + volumeH - top)}
                  fill={c.c >= c.o ? COLORS.up : COLORS.down}
                  opacity={0.34}
                />
              );
            })}
          </g>
        )}

        {/* RSI sub-pane */}
        {overlays.rsi && (
          <SubPane
            top={PAD.top + priceH + volumeH + 6}
            height={56}
            left={PAD.left}
            width={plotW}
            label="RSI (14)"
            domain={[0, 100]}
            guides={[30, 50, 70]}
            series={[{ values: overlays.rsi, color: COLORS.accent }]}
          />
        )}

        {/* MACD sub-pane */}
        {overlays.macd && (
          <SubPane
            top={PAD.top + priceH + volumeH + (overlays.rsi ? 68 : 6)}
            height={56}
            left={PAD.left}
            width={plotW}
            label="MACD (12,26,9)"
            series={[
              { values: overlays.macd.macd, color: COLORS.sma20 },
              { values: overlays.macd.signal, color: COLORS.sma50 },
            ]}
            histogram={overlays.macd.histogram}
          />
        )}

        {/* Drag-to-zoom selection */}
        {drag && Math.abs(drag.to - drag.from) > 1 && (
          <rect
            x={Math.min(x(drag.from), x(drag.to))}
            y={PAD.top}
            width={Math.abs(x(drag.to) - x(drag.from))}
            height={priceH + volumeH}
            fill="var(--accent)"
            opacity={0.1}
            stroke="var(--accent)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}

        {/* Crosshair */}
        {hovered && hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + priceH + volumeH} stroke={COLORS.axis} strokeWidth={0.8} strokeDasharray="3 3" />
            <line x1={PAD.left} x2={PAD.left + plotW} y1={y(hovered.c)} y2={y(hovered.c)} stroke={COLORS.axis} strokeWidth={0.8} strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(hovered.c)} r={3} fill={strokeColor} stroke="var(--bg-panel)" strokeWidth={1.5} />
            <rect x={PAD.left + plotW + 2} y={y(hovered.c) - 7} width={PAD.right - 4} height={14} rx={2} fill={strokeColor} />
            <text
              x={PAD.left + plotW + 6}
              y={y(hovered.c) + 3.5}
              fill="#0b0d11"
              fontSize={9.5}
              fontWeight={700}
              fontFamily="var(--font-mono)"
            >
              {hovered.c.toFixed(decimals)}
            </text>
          </g>
        )}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 pb-1 pt-0.5 text-[10px] text-[var(--text-tertiary)]">
        {cfg.sma20 && <LegendSwatch color={COLORS.sma20} label="SMA 20" />}
        {cfg.sma50 && <LegendSwatch color={COLORS.sma50} label="SMA 50" />}
        {cfg.sma200 && <LegendSwatch color={COLORS.sma200} label="SMA 200" />}
        {cfg.ema12 && <LegendSwatch color={COLORS.ema12} label="EMA 12" dashed />}
        {cfg.ema26 && <LegendSwatch color={COLORS.ema26} label="EMA 26" dashed />}
        {cfg.bollinger && <LegendSwatch color={COLORS.band} label="Bollinger (20, 2σ)" dashed />}
        {comparisonPaths.map((c) => (
          <LegendSwatch key={c.symbol} color={c.color} label={c.symbol} dashed />
        ))}
        {zoom && (
          <span className="ml-auto flex items-center gap-1 text-[var(--accent)]">
            <CrosshairIcon className="h-2.5 w-2.5" aria-hidden />
            Zoomed · {visible.length} bars
          </span>
        )}
      </div>
    </div>
  );

  if (!fullscreen) return chart;

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-[var(--bg-base)] p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[14px] font-semibold">{symbol} — Full Screen Chart</h2>
        <Button size="sm" variant="secondary" onClick={() => setFullscreen(false)} leftIcon={<Minimize2 className="h-3 w-3" />}>
          Exit (Esc)
        </Button>
      </div>
      <div className="panel min-h-0 flex-1 overflow-hidden">{chart}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Sub-panes                                   */
/* -------------------------------------------------------------------------- */

function SubPane({
  top,
  height,
  left,
  width,
  label,
  series,
  domain,
  guides,
  histogram,
}: {
  top: number;
  height: number;
  left: number;
  width: number;
  label: string;
  series: { values: (number | null)[]; color: string }[];
  domain?: [number, number];
  guides?: number[];
  histogram?: (number | null)[] | null;
}) {
  const all = series.flatMap((s) => s.values).filter((v): v is number => v != null);
  const histAll = (histogram ?? []).filter((v): v is number => v != null);
  const min = domain ? domain[0] : Math.min(...all, ...histAll, 0);
  const max = domain ? domain[1] : Math.max(...all, ...histAll, 0);
  const range = max - min || 1;
  const count = series[0]?.values.length ?? 0;

  const sx = (i: number) => left + (count <= 1 ? width / 2 : (i / (count - 1)) * width);
  const sy = (v: number) => top + height - ((v - min) / range) * height;

  const path = (values: (number | null)[]) => {
    let d = '';
    let started = false;
    values.forEach((v, i) => {
      if (v == null) {
        started = false;
        return;
      }
      d += `${started ? 'L' : 'M'}${sx(i).toFixed(2)},${sy(v).toFixed(2)} `;
      started = true;
    });
    return d.trim();
  };

  return (
    <g>
      <rect x={left} y={top} width={width} height={height} fill="var(--bg-panel-2)" opacity={0.4} />
      <text x={left + 4} y={top + 9} fill="var(--text-tertiary)" fontSize={8.5} fontFamily="var(--font-mono)">
        {label}
      </text>
      {guides?.map((g) => (
        <g key={g}>
          <line x1={left} x2={left + width} y1={sy(g)} y2={sy(g)} stroke="var(--border-default)" strokeWidth={0.7} strokeDasharray="2 3" />
          <text x={left + width + 6} y={sy(g) + 3} fill="var(--text-tertiary)" fontSize={8.5} fontFamily="var(--font-mono)">
            {g}
          </text>
        </g>
      ))}
      {!domain && (
        <line x1={left} x2={left + width} y1={sy(0)} y2={sy(0)} stroke="var(--border-default)" strokeWidth={0.7} />
      )}
      {histogram &&
        histogram.map((v, i) =>
          v == null ? null : (
            <rect
              key={`h-${i}`}
              x={sx(i) - Math.max(0.5, (width / count) * 0.3)}
              y={v >= 0 ? sy(v) : sy(0)}
              width={Math.max(1, (width / count) * 0.6)}
              height={Math.max(0.5, Math.abs(sy(v) - sy(0)))}
              fill={v >= 0 ? 'var(--up)' : 'var(--down)'}
              opacity={0.5}
            />
          ),
        )}
      {series.map((s, i) => (
        <path key={i} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={1.1} />
      ))}
    </g>
  );
}

function LegendSwatch({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <svg width="14" height="4" aria-hidden>
        <line x1="0" y1="2" x2="14" y2="2" stroke={color} strokeWidth="2" strokeDasharray={dashed ? '3 2' : undefined} />
      </svg>
      {label}
    </span>
  );
}
