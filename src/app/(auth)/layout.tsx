import type { ReactNode } from 'react';
import Link from 'next/link';
import { BrandMark } from '@/components/layout/Sidebar';
import { AuthShowcase } from '@/components/layout/AuthShowcase';
import { DISCLAIMER_TEXT } from '@/lib/constants';

/** Split-screen auth layout: form on the left, live market showcase on the right. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-[var(--bg-base)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between px-5">
          <Link href="/" aria-label="FinSphere Pro home">
            <BrandMark />
          </Link>
          <Link href="/" className="text-[12px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)]">
            ← Back to site
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 py-6">
          <div className="w-full max-w-[380px]">{children}</div>
        </main>

        <footer className="shrink-0 px-5 py-4">
          <p className="mx-auto max-w-[520px] text-center text-[9.5px] leading-relaxed text-[var(--text-tertiary)]">
            {DISCLAIMER_TEXT}
          </p>
        </footer>
      </div>

      <AuthShowcase />
    </div>
  );
}
