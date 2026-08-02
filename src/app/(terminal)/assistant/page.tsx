'use client';

/**
 * Full-page FinSphere AI workspace: conversation history sidebar, the shared
 * chat surface and a categorised prompt library.
 */

import { useMemo, useState } from 'react';
import { MessageSquare, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useChatStore } from '@/lib/store/chat';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { valuePortfolio } from '@/lib/market/portfolio';
import { SUGGESTED_PROMPTS } from '@/lib/ai/engine';
import { useMounted } from '@/hooks/useMarketData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ChatView } from '@/components/ai/ChatView';
import { cn } from '@/lib/utils/cn';
import { formatRelativeTime, truncate } from '@/lib/utils/format';

const GROUPS = ['Market', 'Instruments', 'Portfolio', 'Learn', 'Produce'] as const;

export default function AssistantPage() {
  const sessions = useChatStore((s) => s.sessions);
  const activeSessionId = useChatStore((s) => s.activeSessionId);
  const newSession = useChatStore((s) => s.newSession);
  const selectSession = useChatStore((s) => s.selectSession);
  const deleteSession = useChatStore((s) => s.deleteSession);
  const send = useChatStore((s) => s.send);

  const portfolios = useWorkspaceStore((s) => s.portfolios);
  const activePortfolioId = useWorkspaceStore((s) => s.activePortfolioId);
  const watchlists = useWorkspaceStore((s) => s.watchlists);
  const mounted = useMounted();

  const [group, setGroup] = useState<(typeof GROUPS)[number]>('Market');

  const context = useMemo(() => {
    const p = portfolios.find((x) => x.id === activePortfolioId) ?? portfolios[0];
    return {
      portfolio: p ? valuePortfolio(p) : null,
      watchlistSymbols: Array.from(new Set(watchlists.flatMap((w) => w.items.map((i) => i.symbol)))),
    };
  }, [portfolios, activePortfolioId, watchlists]);

  const savedMessages = useMemo(
    () => sessions.flatMap((s) => s.messages.filter((m) => m.saved)),
    [sessions],
  );

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="FinSphere AI"
        description="Market analysis in natural language. Every answer is computed from live terminal state — quotes, technicals, fundamentals, your portfolio and the news feed."
        showDemoBadge={false}
        actions={
          <>
            <Badge tone="accent">Educational · not investment advice</Badge>
            <Button size="md" variant="primary" onClick={newSession} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              New conversation
            </Button>
          </>
        }
      />

      <div className="grid gap-3 p-3 sm:p-4 xl:grid-cols-[230px_1fr_260px]">
        {/* History */}
        <Panel title="Conversations" icon={<MessageSquare className="h-3.5 w-3.5" />} bodyClassName="p-1.5" className="hidden xl:flex">
          {sessions.length ? (
            <ul className="space-y-0.5">
              {sessions.map((s) => (
                <li key={s.id}>
                  <div
                    className={cn(
                      'group flex items-start gap-1.5 rounded px-2 py-1.5 transition-colors',
                      activeSessionId === s.id ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-hover)]',
                    )}
                  >
                    <button type="button" onClick={() => selectSession(s.id)} className="min-w-0 flex-1 text-left">
                      <span
                        className={cn(
                          'block truncate text-[11.5px] font-medium',
                          activeSessionId === s.id ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]',
                        )}
                      >
                        {truncate(s.title, 30)}
                      </span>
                      <span className="block text-[9.5px] text-[var(--text-tertiary)]">
                        {s.messages.filter((m) => m.role === 'user').length} messages
                        {mounted ? ` · ${formatRelativeTime(s.updatedAt)}` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSession(s.id)}
                      aria-label={`Delete conversation ${s.title}`}
                      className="shrink-0 rounded p-0.5 text-[var(--text-tertiary)] opacity-0 transition-opacity hover:text-[var(--down)] group-hover:opacity-100"
                    >
                      <Trash2 className="h-2.5 w-2.5" aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 py-6 text-center text-[11.5px] text-[var(--text-tertiary)]">
              No conversations yet.
            </p>
          )}

          {savedMessages.length > 0 && (
            <>
              <p className="label-xs mt-3 px-2">Saved analyses</p>
              <ul className="mt-1 space-y-0.5">
                {savedMessages.slice(0, 6).map((m) => (
                  <li key={m.id} className="rounded bg-[var(--bg-panel-2)] px-2 py-1.5">
                    <p className="text-[10.5px] leading-snug text-[var(--text-secondary)]">
                      {truncate(m.content.replace(/[*#]/g, ''), 82)}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        {/* Chat */}
        <Panel
          title="Conversation"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          bodyClassName="p-0"
          className="min-h-[calc(100dvh-190px)]"
        >
          <ChatView showSuggestions className="min-h-[calc(100dvh-236px)]" />
        </Panel>

        {/* Prompt library */}
        <Panel title="Prompt Library" subtitle="Click to run" className="hidden xl:flex">
          <div className="mb-2 flex flex-wrap gap-1">
            {GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={cn(
                  'rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                  group === g
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
                )}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            {SUGGESTED_PROMPTS.filter((p) => p.group === group).map((p) => (
              <button
                key={p.prompt}
                type="button"
                onClick={() => send(p.prompt, context)}
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2.5 py-2 text-left transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
              >
                <span className="block text-[11.5px] font-medium text-[var(--text-primary)]">{p.label}</span>
                <span className="mt-0.5 block text-[10px] leading-snug text-[var(--text-tertiary)]">{p.prompt}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5">
            <p className="label-xs mb-1">How it works</p>
            <p className="text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
              FinSphere AI classifies your question and runs the matching analysis against live terminal
              state. It computes movers, evaluates instruments across technicals and fundamentals,
              decomposes portfolio risk and summarises news flow. It is not a language model and does not
              hallucinate figures — every number comes from the same engines that power the rest of the
              platform.
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}
