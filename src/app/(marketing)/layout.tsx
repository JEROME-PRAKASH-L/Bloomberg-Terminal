import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandMark } from '@/components/layout/Sidebar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { LinkButton } from '@/components/ui/Button';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[var(--bg-base)]">
      <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4">
          <Link href="/" aria-label="FinSphere Pro">
            <BrandMark />
          </Link>
          <nav className="hidden items-center gap-6 sm:flex" aria-label="Site navigation">
            <Link href="/about" className="text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">About</Link>
            <Link href="/contact" className="text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Contact</Link>
            <Link href="/privacy" className="text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Privacy</Link>
            <Link href="/terms" className="text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Terms</Link>
          </nav>
          <LinkButton href="/dashboard" variant="primary" size="md">Open terminal</LinkButton>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-[1240px] px-4 py-10">
        <Link href="/" className="mb-6 inline-flex items-center gap-1 text-[12px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-3 w-3" aria-hidden />
          Back to home
        </Link>
        {children}
      </main>

      <SiteFooter />
    </div>
  );
}
