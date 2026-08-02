'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { useFlash } from '@/hooks/useMarketData';
import { formatPrice } from '@/lib/utils/format';

/**
 * A number that tweens between values and flashes on change — the visual
 * signature of a live trading terminal.
 *
 * The initial render always shows the exact incoming value so SSR and CSR
 * agree; tweening only begins on subsequent updates.
 */
export function AnimatedNumber({
  value,
  format,
  className,
  duration = 380,
  flash = true,
}: {
  value: number;
  format?: (v: number) => string;
  className?: string;
  duration?: number;
  flash?: boolean;
}) {
  const [display, setDisplay] = useState(value);
  const from = useRef(value);
  const raf = useRef<number | undefined>(undefined);
  const flashClass = useFlash(value);

  useEffect(() => {
    if (from.current === value) return;
    const start = performance.now();
    const origin = from.current;
    const delta = value - origin;

    function step(now: number) {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(origin + delta * eased);
      if (t < 1) raf.current = requestAnimationFrame(step);
      else from.current = value;
    }

    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [value, duration]);

  return (
    <span className={cn('num tabular-nums', flash && flashClass, className)}>
      {format ? format(display) : display.toFixed(2)}
    </span>
  );
}

export function AnimatedPrice({
  value,
  currency,
  className,
}: {
  value: number;
  currency: string;
  className?: string;
}) {
  return (
    <AnimatedNumber
      value={value}
      className={className}
      format={(v) => formatPrice(v, currency)}
    />
  );
}
