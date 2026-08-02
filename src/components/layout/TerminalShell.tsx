'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { Ticker } from './Ticker';
import { NewsPanel } from './NewsPanel';
import { AiPanel } from './AiPanel';
import { CommandPalette } from './CommandPalette';
import { KeyboardShortcuts } from './KeyboardShortcuts';
import { ErrorBoundary } from './ErrorBoundary';

/**
 * The terminal chrome: sidebar, topbar, right rails and the scrolling tape.
 * The main region is the only scroll container, which keeps the chrome fixed
 * exactly as a desktop trading application behaves.
 */
export function TerminalShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--bg-base)]">
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <div className="flex min-h-0 flex-1">
            <main id="main-content" className="min-w-0 flex-1 overflow-y-auto">
              <ErrorBoundary>
                <motion.div
                  key={pathname}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="min-h-full"
                >
                  {children}
                </motion.div>
              </ErrorBoundary>
            </main>
            <NewsPanel />
            <AiPanel />
          </div>
        </div>
      </div>
      <Ticker />
      <CommandPalette />
      <KeyboardShortcuts />
    </div>
  );
}
