'use client';

/**
 * News article card.
 *
 * The cover image is a deterministic gradient derived from the article's seed —
 * visually distinct per story, with no external image dependency and therefore
 * no layout shift or third-party request.
 */

import Link from 'next/link';
import { Bookmark, Flame, Share2 } from 'lucide-react';
import type { NewsArticle } from '@/types/market';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils/cn';
import { formatRelativeTime, hueFromString, truncate } from '@/lib/utils/format';

export function ArticleCard({
  article,
  saved,
  onToggleSave,
  onShare,
  mounted,
}: {
  article: NewsArticle;
  saved: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  mounted: boolean;
}) {
  const hue = hueFromString(article.imageSeed);

  return (
    <article className="panel group flex flex-col overflow-hidden transition-colors hover:border-[var(--border-strong)]">
      {/* Generated cover — deterministic gradient, no external image dependency */}
      <Link href={`/news/${article.id}`} className="relative block h-24 shrink-0 overflow-hidden">
        <div
          className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
          style={{
            background: `linear-gradient(135deg, hsl(${hue} 62% 22%) 0%, hsl(${(hue + 48) % 360} 55% 13%) 55%, hsl(${(hue + 96) % 360} 48% 9%) 100%)`,
          }}
          aria-hidden
        />
        <div className="absolute inset-0 grid-bg opacity-40" aria-hidden />
        <div className="absolute inset-0 flex items-end justify-between p-2">
          <Badge tone="accent">{article.category}</Badge>
          <Badge tone={article.sentiment === 'positive' ? 'up' : article.sentiment === 'negative' ? 'down' : 'neutral'}>
            {article.sentiment}
          </Badge>
        </div>
        {article.trending && (
          <span className="absolute right-2 top-2">
            <Badge tone="warning">
              <Flame className="h-2 w-2" aria-hidden /> Trending
            </Badge>
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col p-3">
        <Link href={`/news/${article.id}`}>
          <h2 className="text-[13.5px] font-semibold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
            {article.headline}
          </h2>
        </Link>
        <p className="mt-1.5 flex-1 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
          {truncate(article.summary, 168)}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {article.relatedSymbols.slice(0, 3).map((s) => (
            <Link
              key={s}
              href={`/markets/${s}`}
              className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
            >
              {s}
            </Link>
          ))}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
          <span className="min-w-0 truncate text-[10px] text-[var(--text-tertiary)]">
            {article.source} · {article.author}
            {mounted ? ` · ${formatRelativeTime(article.publishedAt)}` : ''} · {article.readMinutes} min read
          </span>
          <span className="flex shrink-0 gap-0.5">
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={onToggleSave}
              aria-label={saved ? 'Remove from saved' : 'Save article'}
              className={cn('h-6 w-6', saved && 'text-[var(--accent)]')}
            >
              <Bookmark className={cn('h-3 w-3', saved && 'fill-current')} aria-hidden />
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={onShare} aria-label="Share article" className="h-6 w-6">
              <Share2 className="h-3 w-3" aria-hidden />
            </Button>
          </span>
        </div>
      </div>
    </article>
  );
}
