'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Bookmark, ExternalLink, Flame, Newspaper, Search, X } from 'lucide-react';
import { getNewsPool, NEWS_CATEGORIES } from '@/lib/market/news';
import type { NewsArticle, Sentiment } from '@/types/market';
import { useUiStore } from '@/lib/store/ui';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useMounted } from '@/hooks/useMarketData';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/lib/utils/cn';
import { formatRelativeTime, truncate } from '@/lib/utils/format';

export const SENTIMENT_TONE: Record<Sentiment, 'up' | 'down' | 'neutral'> = {
  positive: 'up',
  negative: 'down',
  neutral: 'neutral',
};

/** Right-hand market news rail. */
export function NewsPanel() {
  const open = useUiStore((s) => s.newsPanelOpen);
  const toggle = useUiStore((s) => s.toggleNewsPanel);
  const savedIds = useWorkspaceStore((s) => s.savedArticleIds);
  const toggleSave = useWorkspaceStore((s) => s.toggleSaveArticle);
  const mounted = useMounted();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');

  const articles = useMemo(() => {
    let items = getNewsPool();
    if (category !== 'all') items = items.filter((a) => a.category === category);
    if (query) {
      const q = query.toLowerCase();
      items = items.filter(
        (a) => a.headline.toLowerCase().includes(q) || a.relatedSymbols.some((s) => s.toLowerCase().includes(q)),
      );
    }
    return items.slice(0, 40);
  }, [category, query]);

  if (!open) return null;

  return (
    <aside className="hidden w-[292px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)] md:flex">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-2.5">
        <span className="flex items-center gap-1.5">
          <Newspaper className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden />
          <h2 className="text-[12px] font-semibold">Market News</h2>
        </span>
        <div className="flex items-center gap-1">
          <Link
            href="/news"
            className="rounded p-1 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            aria-label="Open full news terminal"
            title="Open full news terminal"
          >
            <ExternalLink className="h-3 w-3" aria-hidden />
          </Link>
          <button
            type="button"
            onClick={toggle}
            aria-label="Close news panel"
            className="rounded p-1 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>

      <div className="shrink-0 space-y-1.5 border-b border-[var(--border-subtle)] p-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter headlines…"
          sizeVariant="sm"
          leftIcon={<Search className="h-3 w-3" />}
          aria-label="Filter news headlines"
        />
        <div className="flex gap-1 overflow-x-auto scrollbar-none">
          {['all', ...NEWS_CATEGORIES].slice(0, 8).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                category === c
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
              )}
            >
              {c === 'all' ? 'All' : c.replace(' Markets', '')}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!articles.length ? (
          <EmptyState
            compact
            icon={<Newspaper className="h-4 w-4" />}
            title="No headlines"
            description="Adjust the filter to see more stories."
          />
        ) : (
          articles.map((article) => (
            <NewsRow
              key={article.id}
              article={article}
              saved={savedIds.includes(article.id)}
              onToggleSave={() => toggleSave(article.id)}
              mounted={mounted}
            />
          ))
        )}
      </div>
    </aside>
  );
}

export function NewsRow({
  article,
  saved,
  onToggleSave,
  mounted,
}: {
  article: NewsArticle;
  saved: boolean;
  onToggleSave: () => void;
  mounted: boolean;
}) {
  return (
    <article className="group border-b border-[var(--border-subtle)] p-2.5 transition-colors hover:bg-[var(--bg-hover)]">
      <div className="mb-1 flex items-center gap-1.5">
        <Badge tone={SENTIMENT_TONE[article.sentiment] === 'up' ? 'up' : SENTIMENT_TONE[article.sentiment] === 'down' ? 'down' : 'outline'} className="px-1 py-0 text-[8.5px]">
          {article.sentiment}
        </Badge>
        {article.trending && (
          <Badge tone="accent" className="px-1 py-0 text-[8.5px]">
            <Flame className="h-2 w-2" aria-hidden /> Hot
          </Badge>
        )}
        <span className="ml-auto text-[9.5px] text-[var(--text-tertiary)]">
          {mounted ? formatRelativeTime(article.publishedAt) : ''}
        </span>
      </div>

      <Link href={`/news/${article.id}`} className="block">
        <h3 className="text-[12px] font-semibold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
          {article.headline}
        </h3>
        <p className="mt-1 text-[10.5px] leading-snug text-[var(--text-tertiary)]">
          {truncate(article.summary, 118)}
        </p>
      </Link>

      <div className="mt-1.5 flex items-center gap-1.5">
        <span className="text-[9.5px] font-medium text-[var(--text-tertiary)]">{article.source}</span>
        {article.relatedSymbols.slice(0, 2).map((s) => (
          <Link
            key={s}
            href={`/markets/${s}`}
            className="rounded bg-[var(--bg-elevated)] px-1 text-[9.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
          >
            {s}
          </Link>
        ))}
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={onToggleSave}
          aria-label={saved ? 'Remove from saved articles' : 'Save article'}
          className={cn('ml-auto h-5 w-5', saved && 'text-[var(--accent)]')}
        >
          <Bookmark className={cn('h-3 w-3', saved && 'fill-current')} aria-hidden />
        </Button>
      </div>
    </article>
  );
}
