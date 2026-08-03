'use client';

import Link from 'next/link';
import { BrandMark } from './Sidebar';
import { FOOTER_LINKS, DISCLAIMER_TEXT, APP_NAME } from '@/lib/constants';

/** Marketing/legal footer used on the landing and static pages. */
export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-10">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid gap-8 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <BrandMark />
            <p className="mt-3 max-w-xs text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
              A professional financial intelligence platform for market analysis, portfolio tracking, research,
              reporting and simulated trading.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['Next.js', 'TypeScript', 'Supabase', 'Tailwind'].map((t) => (
                <span key={t} className="rounded border border-[var(--border-default)] px-1.5 py-0.5 text-[9.5px] text-[var(--text-tertiary)]">
                  {t}
                </span>
              ))}
            </div>
          </div>

          {FOOTER_LINKS.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <p className="label-xs mb-2.5">{group.title}</p>
              <ul className="space-y-1.5">
                {group.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[12px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--accent)]">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-8 border-t border-[var(--border-subtle)] pt-5">
          <p className="text-[10px] leading-relaxed text-[var(--text-tertiary)]">
            <strong className="text-[var(--text-secondary)]">Disclaimer.</strong> {DISCLAIMER_TEXT}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[10.5px] text-[var(--text-tertiary)]">
              © {new Date().getFullYear()} {APP_NAME}. A demonstration platform — not affiliated with any
              financial data provider or exchange.
            </p>
            <div className="flex gap-4">
              <Link href="/privacy" className="text-[10.5px] text-[var(--text-tertiary)] hover:text-[var(--accent)]">Privacy</Link>
              <Link href="/terms" className="text-[10.5px] text-[var(--text-tertiary)] hover:text-[var(--accent)]">Terms</Link>
              <Link href="/contact" className="text-[10.5px] text-[var(--text-tertiary)] hover:text-[var(--accent)]">Contact</Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
