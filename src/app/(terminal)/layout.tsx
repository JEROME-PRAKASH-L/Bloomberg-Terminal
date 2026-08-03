'use client';

import type { ReactNode } from 'react';
import { TerminalShell } from '@/components/layout/TerminalShell';
import { AuthGuard } from '@/components/layout/AuthGuard';

export default function TerminalLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <TerminalShell>{children}</TerminalShell>
    </AuthGuard>
  );
}
