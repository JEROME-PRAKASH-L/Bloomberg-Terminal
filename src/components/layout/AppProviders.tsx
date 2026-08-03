'use client';

/**
 * Client-side bootstrap: theme application, demo data seeding, the live tick
 * loop, alert evaluation and the global toast host.
 *
 * Deliberately does not gate rendering on hydration — the server already
 * renders real data, so there is no loading flash.
 */

import { useEffect, type ReactNode } from 'react';
import { useAuthStore } from '@/lib/store/auth';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore, applyTheme } from '@/lib/store/ui';
import { onTick, useTickerStore } from '@/lib/store/ticker';
import { ToastHost } from './ToastHost';
import { ErrorBoundary } from './ErrorBoundary';

export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useUiStore((s) => s.theme);
  const initialise = useAuthStore((s) => s.initialise);
  const seedDemoData = useWorkspaceStore((s) => s.seedDemoData);
  const evaluateAlerts = useWorkspaceStore((s) => s.evaluateAlerts);
  const processOpenOrders = useWorkspaceStore((s) => s.processOpenOrders);
  const start = useTickerStore((s) => s.start);
  const stop = useTickerStore((s) => s.stop);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    void initialise();
    seedDemoData();
  }, [initialise, seedDemoData]);

  useEffect(() => {
    start();
    // Alerts and resting orders are evaluated on the same cadence as the tape.
    const off = onTick(() => {
      evaluateAlerts();
      processOpenOrders();
    });
    return () => {
      off();
      stop();
    };
  }, [start, stop, evaluateAlerts, processOpenOrders]);

  // Pause the tick loop when the tab is hidden — saves battery on mobile and
  // avoids a burst of catch-up renders on return.
  useEffect(() => {
    function onVisibility() {
      if (document.hidden) stop();
      else start();
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [start, stop]);

  return (
    <ErrorBoundary>
      {children}
      <ToastHost />
    </ErrorBoundary>
  );
}
