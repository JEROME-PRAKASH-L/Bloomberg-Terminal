'use client';

/**
 * Financial news terminal — categorised feed with sentiment tagging, search,
 * saved articles, trending stories and an AI-generated digest.
 */

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bookmark,
  Flame,
  Newspaper,
  Search,
  Share2,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';
import type { NewsArticle, NewsCategory, Sentiment } from '@/types/market';
import { NEWS_CATEGORIES, newsDigest, queryNews, trendingNews } from '@/lib/market/news';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useDebounced, useMounted } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { ArticleCard } from '@/components/news/ArticleCard';
import { cn } from '@/lib/utils/cn';
import { formatRelativeTime, truncate, hueFromString } from '@/lib/utils/format';

const SENTIMENTS: Sentiment[] = ['positive', 'neutral', 'negative'];

export default function NewsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-[12px] text-[var(--text-tertiary)]">Loading news…</div>}>
      <NewsContent />
    </Suspense>
  );
}

function NewsContent() {
  const params = useSearchParams();
  const savedIds = useWorkspaceStore((s) => s.savedArticleIds);
  const toggleSave = useWorkspaceStore((s) => s.toggleSaveArticle);
  const toast = useUiStore((s) => s.toast);
  const mounted = useMounted();

  const [query, setQuery] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState<NewsCategory | 'all'>('all');
  const [sentiments, setSentiments] = useState<Sentiment[]>([]);
  const [sort, setSort] = useState<'latest' | 'relevance' | 'trending'>('latest');
  const [view, setView] = useState('feed');
  const [limit, setLimit] = useState(24);

  const debounced = useDebounced(query, 200);

  const { items, total } = useMemo(
    () =>
      queryNews({
        query: debounced || undefined,
        categories: category === 'all' ? undefined : [category],
        sentiments: sentiments.length ? sentiments : undefined,
        sort,
        limit,
      }),
    [debounced, category, sentiments, sort, limit],
  );

  const trending = useMemo(() => trendingNews(6), []);
  const saved = useMemo(() => {
    const all = queryNews({ limit: 500 }).items;
    return all.filter((a) => savedIds.includes(a.id));
  }, [savedIds]);

  const digest = useMemo(() => newsDigest(queryNews({ limit: 40 }).items), []);

  const displayed = view === 'saved' ? saved : view === 'trending' ? trending : items;

  function share(article: NewsArticle) {
    const url = `${window.location.origin}/news/${article.id}`;
    if (navigator.share) {
      void navigator.share({ title: article.headline, text: article.summary, url }).catch(() => undefined);
      return;
    }
    void navigator.clipboard.writeText(url).then(
      () => toast({ title: 'Link copied', description: 'Article URL copied to your clipboard.', variant: 'success' }),
      () => toast({ title: 'Could not copy link', variant: 'error' }),
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Financial News"
        description="Categorised market coverage with sentiment tagging and related instruments. Headlines are generated from the live tape, so direction always matches price action."
        actions={
          <Tabs
            variant="segmented"
            size="sm"
            layoutId="news-sort"
            active={sort}
            onChange={(v) => setSort(v as typeof sort)}
            items={[
              { id: 'latest', label: 'Latest' },
              { id: 'relevance', label: 'Relevance' },
              { id: 'trending', label: 'Trending' },
            ]}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search headlines, symbols or categories…"
            sizeVariant="sm"
            leftIcon={<Search className="h-3 w-3" />}
            className="max-w-xs"
            aria-label="Search news"
          />
          <div className="flex gap-1">
            {SENTIMENTS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={sentiments.includes(s)}
                onClick={() =>
                  setSentiments((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))
                }
                className={cn(
                  'flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-medium capitalize transition-colors',
                  sentiments.includes(s)
                    ? s === 'positive'
                      ? 'border-[color-mix(in_srgb,var(--up)_40%,transparent)] bg-up-soft text-up'
                      : s === 'negative'
                        ? 'border-[color-mix(in_srgb,var(--down)_40%,transparent)] bg-down-soft text-down'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                )}
              >
                {s === 'positive' ? <TrendingUp className="h-2.5 w-2.5" aria-hidden /> : s === 'negative' ? <TrendingDown className="h-2.5 w-2.5" aria-hidden /> : <Minus className="h-2.5 w-2.5" aria-hidden />}
                {s}
              </button>
            ))}
          </div>
          <Tabs
            variant="segmented"
            size="sm"
            layoutId="news-view"
            active={view}
            onChange={setView}
            items={[
              { id: 'feed', label: 'Feed', count: total },
              { id: 'trending', label: 'Trending', count: trending.length },
              { id: 'saved', label: 'Saved', count: saved.length },
            ]}
            className="ml-auto"
          />
        </div>
      </PageHeader>

      <div className="grid gap-3 p-3 sm:p-4 xl:grid-cols-[1fr_290px]">
        <div className="space-y-3">
          {/* Categories */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={cn(
                'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                category === 'all'
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
              )}
            >
              All categories
            </button>
            {NEWS_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                  category === c
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                )}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Articles */}
          {!displayed.length ? (
            <Panel>
              <EmptyState
                icon={<Newspaper className="h-5 w-5" />}
                title={view === 'saved' ? 'No saved articles' : 'No stories match'}
                description={
                  view === 'saved'
                    ? 'Bookmark articles from the feed to read them later.'
                    : 'Try a different search term, category or sentiment filter.'
                }
              />
            </Panel>
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                {displayed.map((article) => (
                  <ArticleCard
                    key={article.id}
                    article={article}
                    saved={savedIds.includes(article.id)}
                    onToggleSave={() => {
                      toggleSave(article.id);
                      toast({
                        title: savedIds.includes(article.id) ? 'Removed from saved' : 'Article saved',
                        variant: 'success',
                      });
                    }}
                    onShare={() => share(article)}
                    mounted={mounted}
                  />
                ))}
              </div>

              {view === 'feed' && items.length < total && (
                <div className="flex justify-center">
                  <Button variant="secondary" onClick={() => setLimit((l) => l + 24)}>
                    Load more ({total - items.length} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-3">
          <Panel title="AI News Digest" icon={<Sparkles className="h-3.5 w-3.5" />}>
            <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">{digest}</p>
            <Link
              href="/assistant"
              className="mt-2 inline-block text-[11px] font-semibold text-[var(--accent)] hover:underline"
            >
              Ask FinSphere AI for more →
            </Link>
          </Panel>

          <Panel title="Trending Now" icon={<Flame className="h-3.5 w-3.5" />} bodyClassName="p-0">
            {trending.map((a, i) => (
              <Link
                key={a.id}
                href={`/news/${a.id}`}
                className="flex gap-2 border-b border-[var(--border-subtle)] p-2.5 last:border-0 transition-colors hover:bg-[var(--bg-hover)]"
              >
                <span className="num text-[16px] font-bold text-[var(--border-strong)]">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-medium leading-snug text-[var(--text-primary)]">
                    {truncate(a.headline, 82)}
                  </span>
                  <span className="mt-0.5 block text-[9.5px] text-[var(--text-tertiary)]">
                    {a.source} · {a.category}
                  </span>
                </span>
              </Link>
            ))}
          </Panel>

          <Panel title="Coverage Breakdown">
            {NEWS_CATEGORIES.slice(0, 9).map((c) => {
              const count = queryNews({ categories: [c], limit: 500 }).total;
              const max = 40;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className="mb-1.5 block w-full text-left"
                >
                  <span className="flex items-center justify-between text-[11px]">
                    <span className="truncate text-[var(--text-secondary)]">{c}</span>
                    <span className="num text-[var(--text-tertiary)]">{count}</span>
                  </span>
                  <span className="mt-0.5 block h-1 rounded-full bg-[var(--bg-elevated)]">
                    <span
                      className="block h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.min(100, (count / max) * 100)}%` }}
                    />
                  </span>
                </button>
              );
            })}
          </Panel>
        </div>
      </div>
    </>
  );
}
