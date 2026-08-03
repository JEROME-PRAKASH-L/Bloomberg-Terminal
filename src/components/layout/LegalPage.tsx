import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  list?: string[];
}

/**
 * Shared layout for policy documents: sticky table of contents plus numbered
 * sections, so privacy and terms stay structurally identical.
 */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
  footer,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
  footer?: ReactNode;
}) {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  return (
    <>
      <div className="mb-8 max-w-3xl">
        <Badge tone="accent" className="mb-3">Legal</Badge>
        <h1 className="text-[32px] font-bold leading-tight tracking-tight text-[var(--text-primary)]">{title}</h1>
        <p className="mt-2 text-[11.5px] text-[var(--text-tertiary)]">Last updated: {updated}</p>
        <p className="mt-4 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">{intro}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block" aria-label="Table of contents">
          <div className="sticky top-20">
            <p className="label-xs mb-2">Contents</p>
            <ol className="space-y-1">
              {sections.map((s, i) => (
                <li key={s.heading}>
                  <a
                    href={`#${slug(s.heading)}`}
                    className="flex gap-2 text-[11.5px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--accent)]"
                  >
                    <span className="num shrink-0">{String(i + 1).padStart(2, '0')}</span>
                    <span>{s.heading}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <article className="max-w-3xl space-y-7">
          {sections.map((section, i) => (
            <section key={section.heading} id={slug(section.heading)} className="scroll-mt-20">
              <h2 className="mb-2.5 flex items-baseline gap-2 text-[17px] font-bold text-[var(--text-primary)]">
                <span className="num text-[13px] text-[var(--accent)]">{String(i + 1).padStart(2, '0')}</span>
                {section.heading}
              </h2>
              {section.paragraphs?.map((p, k) => (
                <p key={k} className="mb-2.5 text-[13px] leading-[1.75] text-[var(--text-secondary)]">
                  {p}
                </p>
              ))}
              {section.list && (
                <ul className="mt-2 space-y-1.5">
                  {section.list.map((item, k) => (
                    <li key={k} className="flex gap-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {footer}
        </article>
      </div>
    </>
  );
}
