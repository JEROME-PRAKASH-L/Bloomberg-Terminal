'use client';

import { use, useMemo } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Bookmark, Clock, Flame, Share2, User } from 'lucide-react';
import { getArticle, getNewsPool, queryNews } from '@/lib/market/news';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useMounted } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { QuoteTable } from '@/components/market/QuoteTable';
import { cn } from '@/lib/utils/cn';
import { DISCLAIMER_TEXT } from '@/lib/constants';
import { formatDateTime, formatRelativeTime, hueFromString, truncate } from '@/lib/utils/format';

export default function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const article = getArticle(decodeURIComponent(id));

  if (!article) notFound();

  return <ArticleView id={article.id} />;
}

function ArticleView({ id }: { id: string }) {
  const article = getArticle(id)!;
  const savedIds = useWorkspaceStore((s) => s.savedArticleIds);
  const toggleSave = useWorkspaceStore((s) => s.toggleSaveArticle);
  const toast = useUiStore((s) => s.toast);
  const mounted = useMounted();

  const saved = savedIds.includes(article.id);
  const hue = hueFromString(article.imageSeed);

  const related = useMemo(
    () =>
      getNewsPool()
        .filter((a) => a.id !== article.id && (a.category === article.category || a.relatedSymbols.some((s) => article.relatedSymbols.includes(s))))
        .slice(0, 6),
    [article],
  );

  const sameCategory = useMemo(
    () => queryNews({ categories: [article.category], limit: 500 }).total,
    [article.category],
  );

  function share() {
    const url = window.location.href;
    if (navigator.share) {
      void navigator.share({ title: article.headline, text: article.summary, url }).catch(() => undefined);
      return;
    }
    void navigator.clipboard.writeText(url).then(
      () => toast({ title: 'Link copied', variant: 'success' }),
      () => toast({ title: 'Could not copy link', variant: 'error' }),
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={article.category}
        title={truncate(article.headline, 96)}
        showDemoBadge={false}
        actions={
          <>
            <Link href="/news">
              <Button size="md" variant="ghost" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
                Back to news
              </Button>
            </Link>
            <Button
              size="md"
              variant={saved ? 'outline' : 'secondary'}
              onClick={() => {
                toggleSave(article.id);
                toast({ title: saved ? 'Removed from saved' : 'Article saved', variant: 'success' });
              }}
              leftIcon={<Bookmark className={cn('h-3.5 w-3.5', saved && 'fill-current')} />}
            >
              {saved ? 'Saved' : 'Save'}
            </Button>
            <Button size="md" variant="secondary" onClick={share} leftIcon={<Share2 className="h-3.5 w-3.5" />}>
              Share
            </Button>
          </>
        }
      />

      <div className="grid gap-3 p-3 sm:p-4 xl:grid-cols-[1fr_300px]">
        <article className="space-y-3">
          <div className="panel overflow-hidden">
            <div className="relative h-40 sm:h-52">
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(135deg, hsl(${hue} 62% 24%) 0%, hsl(${(hue + 48) % 360} 55% 14%) 55%, hsl(${(hue + 96) % 360} 48% 9%) 100%)`,
                }}
                aria-hidden
              />
              <div className="absolute inset-0 grid-bg opacity-40" aria-hidden />
              <div className="absolute inset-0 flex flex-col justify-end gap-2 p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="accent">{article.category}</Badge>
                  <Badge tone={article.sentiment === 'positive' ? 'up' : article.sentiment === 'negative' ? 'down' : 'neutral'}>
                    {article.sentiment} · {article.sentimentScore > 0 ? '+' : ''}
                    {article.sentimentScore.toFixed(2)}
                  </Badge>
                  {article.trending && (
                    <Badge tone="warning">
                      <Flame className="h-2 w-2" aria-hidden /> Trending
                    </Badge>
                  )}
                </div>
                <h1 className="max-w-3xl text-[20px] font-bold leading-tight text-white sm:text-[24px]">
                  {article.headline}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[var(--border-subtle)] px-4 py-2 text-[11px] text-[var(--text-tertiary)]">
              <span className="flex items-center gap-1">
                <User className="h-3 w-3" aria-hidden />
                {article.author} · {article.source}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden />
                {formatDateTime(article.publishedAt)}
                {mounted ? ` (${formatRelativeTime(article.publishedAt)})` : ''}
              </span>
              <span>{article.readMinutes} min read</span>
            </div>

            <div className="p-4">
              <p className="mb-4 border-l-2 border-[var(--accent)] pl-3 text-[14px] font-medium leading-relaxed text-[var(--text-primary)]">
                {article.summary}
              </p>
              <div className="space-y-3">
                {article.body.split('\n\n').map((para, i) => (
                  <p key={i} className="text-[13px] leading-[1.75] text-[var(--text-secondary)]">
                    {para}
                  </p>
                ))}
              </div>

              <p className="mt-5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
                {DISCLAIMER_TEXT}
              </p>
            </div>
          </div>

          {article.relatedSymbols.length > 0 && (
            <Panel title="Related Instruments" subtitle="Live prices for instruments referenced in this story" flush>
              <QuoteTable
                symbols={article.relatedSymbols}
                columns={['symbol', 'name', 'price', 'change', 'changePercent', 'volume', 'sparkline']}
                dense
              />
            </Panel>
          )}
        </article>

        <aside className="space-y-3">
          <Panel title="Sentiment Analysis">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[var(--text-secondary)]">Story sentiment</span>
              <span
                className={cn(
                  'num text-[16px] font-bold capitalize',
                  article.sentiment === 'positive' ? 'text-up' : article.sentiment === 'negative' ? 'text-down' : 'text-flat',
                )}
              >
                {article.sentiment}
              </span>
            </div>
            <div className="relative mt-2 h-1.5 rounded-full bg-gradient-to-r from-[var(--down)] via-[var(--flat)] to-[var(--up)]">
              <span
                className="absolute top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-full bg-[var(--text-primary)] shadow"
                style={{ left: `${((article.sentimentScore + 1) / 2) * 100}%` }}
                aria-hidden
              />
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
              Score {article.sentimentScore.toFixed(2)} on a −1 to +1 scale. Sentiment is derived from the
              story&apos;s framing and is consistent with the referenced instruments&apos; price action.
            </p>
          </Panel>

          <Panel title="Related Coverage" subtitle={`${sameCategory} stories in ${article.category}`} bodyClassName="p-0">
            {related.map((a) => (
              <Link
                key={a.id}
                href={`/news/${a.id}`}
                className="block border-b border-[var(--border-subtle)] p-2.5 last:border-0 transition-colors hover:bg-[var(--bg-hover)]"
              >
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                      a.sentiment === 'positive' ? 'bg-[var(--up)]' : a.sentiment === 'negative' ? 'bg-[var(--down)]' : 'bg-[var(--flat)]',
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-medium leading-snug text-[var(--text-primary)]">
                      {truncate(a.headline, 84)}
                    </p>
                    <p className="mt-0.5 text-[9.5px] text-[var(--text-tertiary)]">
                      {a.source} · {a.category}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </Panel>
        </aside>
      </div>
    </>
  );
}
