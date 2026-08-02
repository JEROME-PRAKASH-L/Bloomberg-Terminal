'use client';

/**
 * Shared FinSphere AI conversation surface.
 *
 * Used by both the side panel and the full-page assistant, so the rendering of
 * markdown-ish content, structured attachments, typing animation and message
 * actions exists once.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  Bookmark,
  Check,
  Copy,
  FileText,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ChatAttachment, ChatMessage } from '@/types/app';
import { useChatStore } from '@/lib/store/chat';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { valuePortfolio } from '@/lib/market/portfolio';
import { getNewsPool } from '@/lib/market/news';
import { SUGGESTED_PROMPTS } from '@/lib/ai/engine';
import { useLiveQuotes } from '@/hooks/useMarketData';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils/cn';
import { formatPercent, formatPrice } from '@/lib/utils/format';
import { ChangePill } from '@/components/market/PriceChange';

/* -------------------------------------------------------------------------- */
/*                            Lightweight markdown                             */
/* -------------------------------------------------------------------------- */

/** Renders **bold**, *italic* and `code` inline. Nothing else is needed here. */
function inline(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="text-[var(--text-tertiary)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={key} className="rounded bg-[var(--bg-elevated)] px-1 py-px text-[11px] text-[var(--accent)]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={key}>{part}</span>;
  });
}

function MarkdownBlock({ content }: { content: string }) {
  const blocks = content.split('\n\n');
  return (
    <div className="space-y-2">
      {blocks.map((block, bi) => {
        const lines = block.split('\n');
        const isList = lines.every((l) => /^\s*(·|\d+\.)\s/.test(l));
        if (isList) {
          return (
            <ul key={bi} className="space-y-1">
              {lines.map((line, li) => (
                <li key={li} className="flex gap-1.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span>{inline(line.replace(/^\s*(·|\d+\.)\s/, ''), `${bi}-${li}`)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bi} className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
            {lines.map((line, li) => (
              <span key={li}>
                {inline(line, `${bi}-${li}`)}
                {li < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Attachments                                  */
/* -------------------------------------------------------------------------- */

function QuoteTable({ symbols, title }: { symbols: string[]; title: string }) {
  const quotes = useLiveQuotes(symbols);
  if (!quotes.length) return null;
  return (
    <div className="mt-2 overflow-hidden rounded border border-[var(--border-subtle)]">
      <div className="label-xs border-b border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1">
        {title}
      </div>
      <table className="w-full text-[11px]">
        <tbody>
          {quotes.map((q) => (
            <tr key={q.symbol} className="border-b border-[var(--border-subtle)] last:border-0">
              <td className="px-2 py-1">
                <Link href={`/markets/${q.symbol}`} className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">
                  {q.symbol}
                </Link>
              </td>
              <td className="hidden max-w-[140px] truncate px-2 py-1 text-[var(--text-tertiary)] sm:table-cell">
                {q.name}
              </td>
              <td className="num px-2 py-1 text-right text-[var(--text-primary)]">
                {formatPrice(q.price, q.currency)}
              </td>
              <td className="px-2 py-1 text-right">
                <ChangePill value={q.changePercent} size="xs" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MetricGrid({ title, metrics }: { title: string; metrics: { label: string; value: string; tone?: string }[] }) {
  return (
    <div className="mt-2 overflow-hidden rounded border border-[var(--border-subtle)]">
      <div className="label-xs border-b border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1">{title}</div>
      <div className="grid grid-cols-2 gap-px bg-[var(--border-subtle)] sm:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className="bg-[var(--bg-panel)] px-2 py-1.5">
            <p className="label-xs">{m.label}</p>
            <p
              className={cn(
                'num mt-0.5 text-[12px] font-semibold',
                m.tone === 'up' ? 'text-up' : m.tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]',
              )}
            >
              {m.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniBarChart({ title, data, unit }: { title: string; data: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 0.01);
  const hasNegative = data.some((d) => d.value < 0);
  return (
    <div className="mt-2 overflow-hidden rounded border border-[var(--border-subtle)]">
      <div className="label-xs border-b border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1">{title}</div>
      <div className="space-y-1 p-2">
        {data.map((d) => {
          const pct = (Math.abs(d.value) / max) * (hasNegative ? 50 : 100);
          return (
            <div key={d.label} className="flex items-center gap-2">
              <span className="w-[86px] shrink-0 truncate text-[10.5px] text-[var(--text-tertiary)]">{d.label}</span>
              <span className="relative h-2.5 flex-1 rounded-sm bg-[var(--bg-elevated)]">
                <span
                  className={cn('absolute top-0 h-full rounded-sm', d.value >= 0 ? 'bg-[var(--up)]' : 'bg-[var(--down)]')}
                  style={{
                    width: `${pct}%`,
                    left: hasNegative ? (d.value >= 0 ? '50%' : `${50 - pct}%`) : 0,
                  }}
                />
              </span>
              <span
                className={cn(
                  'num w-[52px] shrink-0 text-right text-[10.5px] font-semibold',
                  d.value >= 0 ? 'text-up' : 'text-down',
                )}
              >
                {d.value >= 0 ? '+' : ''}
                {d.value.toFixed(2)}
                {unit ?? ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NewsList({ title, ids }: { title: string; ids: string[] }) {
  const pool = useMemo(() => getNewsPool(), []);
  const items = ids.map((id) => pool.find((a) => a.id === id)).filter(Boolean);
  if (!items.length) return null;
  return (
    <div className="mt-2 overflow-hidden rounded border border-[var(--border-subtle)]">
      <div className="label-xs border-b border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1">{title}</div>
      <ul>
        {items.map((a) => (
          <li key={a!.id} className="border-b border-[var(--border-subtle)] px-2 py-1.5 last:border-0">
            <Link href={`/news/${a!.id}`} className="text-[11.5px] font-medium text-[var(--text-primary)] hover:text-[var(--accent)]">
              {a!.headline}
            </Link>
            <p className="mt-0.5 text-[10px] text-[var(--text-tertiary)]">
              {a!.source} · {a!.category} · {a!.sentiment}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Attachment({ attachment }: { attachment: ChatAttachment }) {
  switch (attachment.kind) {
    case 'quote-table':
      return <QuoteTable title={attachment.title} symbols={attachment.symbols} />;
    case 'metric-grid':
      return <MetricGrid title={attachment.title} metrics={attachment.metrics} />;
    case 'bar-chart':
      return <MiniBarChart title={attachment.title} data={attachment.data} unit={attachment.unit} />;
    case 'news-list':
      return <NewsList title={attachment.title} ids={attachment.ids} />;
    case 'links':
      return (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {attachment.links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="inline-flex items-center gap-1 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--accent)] transition-colors hover:brightness-110"
            >
              {l.label} →
            </Link>
          ))}
        </div>
      );
    default:
      return null;
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Messages                                   */
/* -------------------------------------------------------------------------- */

/** Reveals text progressively — the assistant's "typing" effect. */
function useTypewriter(text: string, enabled: boolean, onDone: () => void): string {
  const [shown, setShown] = useState(enabled ? '' : text);

  useEffect(() => {
    if (!enabled) {
      setShown(text);
      return;
    }
    let i = 0;
    setShown('');
    // Reveal in chunks so long analyses do not take forever.
    const chunk = Math.max(3, Math.round(text.length / 220));
    const id = setInterval(() => {
      i += chunk;
      if (i >= text.length) {
        setShown(text);
        clearInterval(id);
        onDone();
      } else {
        setShown(text.slice(0, i));
      }
    }, 14);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, enabled]);

  return shown;
}

function MessageBubble({ message, streaming }: { message: ChatMessage; streaming: boolean }) {
  const finishStreaming = useChatStore((s) => s.finishStreaming);
  const toggleSaved = useChatStore((s) => s.toggleSaved);
  const toast = useUiStore((s) => s.toast);
  const [copied, setCopied] = useState(false);
  const shown = useTypewriter(message.content, streaming, finishStreaming);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-lg rounded-br-sm border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2">
          <p className="text-[12px] leading-relaxed text-[var(--text-primary)]">{message.content}</p>
        </div>
      </div>
    );
  }

  const done = !streaming || shown.length >= message.content.length;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      toast({ title: 'Response copied', variant: 'success' });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ title: 'Copy failed', description: 'Clipboard access was denied.', variant: 'error' });
    }
  }

  return (
    <div className="flex gap-2">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--accent-border)] bg-[var(--accent-soft)]">
        <Sparkles className="h-3 w-3 text-[var(--accent)]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <MarkdownBlock content={shown} />
        {streaming && !done && <span className="caret" aria-hidden />}

        {done && message.attachments?.map((a, i) => <Attachment key={i} attachment={a} />)}

        {done && (
          <div className="mt-2 flex items-center gap-1">
            <Button size="xs" variant="ghost" onClick={copy} leftIcon={copied ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                toggleSaved(message.id);
                toast({ title: message.saved ? 'Removed from saved' : 'Analysis saved', variant: 'success' });
              }}
              leftIcon={<Bookmark className={cn('h-2.5 w-2.5', message.saved && 'fill-current')} />}
              className={cn(message.saved && 'text-[var(--accent)]')}
            >
              {message.saved ? 'Saved' : 'Save'}
            </Button>
            <Link href="/reports">
              <Button size="xs" variant="ghost" leftIcon={<FileText className="h-2.5 w-2.5" />}>
                Report
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Chat view                                   */
/* -------------------------------------------------------------------------- */

export function ChatView({
  compact,
  className,
  showSuggestions = true,
}: {
  compact?: boolean;
  className?: string;
  showSuggestions?: boolean;
}) {
  const ensureSession = useChatStore((s) => s.ensureSession);
  const sessions = useChatStore((s) => s.sessions);
  const activeSessionId = useChatStore((s) => s.activeSessionId);
  const streamingId = useChatStore((s) => s.streamingId);
  const thinking = useChatStore((s) => s.thinking);
  const send = useChatStore((s) => s.send);
  const clearActive = useChatStore((s) => s.clearActive);

  const portfolios = useWorkspaceStore((s) => s.portfolios);
  const activePortfolioId = useWorkspaceStore((s) => s.activePortfolioId);
  const watchlists = useWorkspaceStore((s) => s.watchlists);

  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ensureSession();
  }, [ensureSession]);

  const messages = useMemo(
    () => sessions.find((s) => s.id === activeSessionId)?.messages ?? [],
    [sessions, activeSessionId],
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, thinking]);

  const context = useMemo(() => {
    const portfolio = portfolios.find((p) => p.id === activePortfolioId) ?? portfolios[0];
    return {
      portfolio: portfolio ? valuePortfolio(portfolio) : null,
      watchlistSymbols: Array.from(new Set(watchlists.flatMap((w) => w.items.map((i) => i.symbol)))),
    };
  }, [portfolios, activePortfolioId, watchlists]);

  function submit(text?: string) {
    const content = (text ?? input).trim();
    if (!content || thinking) return;
    send(content, context);
    setInput('');
    textareaRef.current?.focus();
  }

  const isEmpty = messages.length <= 1;

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} streaming={streamingId === m.id} />
        ))}

        <AnimatePresence>
          {thinking && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded border border-[var(--accent-border)] bg-[var(--accent-soft)]">
                <Sparkles className="h-3 w-3 animate-pulse text-[var(--accent)]" aria-hidden />
              </span>
              <span className="flex gap-1" aria-label="FinSphere AI is thinking">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                    style={{ animation: `pulse-dot 1.1s ${i * 0.16}s ease-in-out infinite` }}
                  />
                ))}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {isEmpty && showSuggestions && (
          <div className="space-y-2 pt-1">
            <p className="label-xs">Suggested prompts</p>
            <div className={cn('grid gap-1.5', compact ? 'grid-cols-1' : 'grid-cols-2')}>
              {SUGGESTED_PROMPTS.slice(0, compact ? 8 : 12).map((p) => (
                <button
                  key={p.prompt}
                  type="button"
                  onClick={() => submit(p.prompt)}
                  className="group flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5 text-left transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
                >
                  <span className="min-w-0 truncate text-[11.5px] text-[var(--text-secondary)] group-hover:text-[var(--accent)]">
                    {p.label}
                  </span>
                  <Badge tone="outline" className="shrink-0 px-1 py-0 text-[8.5px]">
                    {p.group}
                  </Badge>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-[var(--border-subtle)] p-2">
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={compact ? 2 : 3}
            placeholder="Ask about markets, an instrument, or your portfolio…"
            aria-label="Message FinSphere AI"
            className="w-full resize-none rounded border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 py-2 pr-9 text-[12.5px] text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-border)]"
          />
          <Button
            size="icon-sm"
            variant="primary"
            onClick={() => submit()}
            disabled={!input.trim() || thinking}
            aria-label="Send message"
            className="absolute bottom-2 right-1.5"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-[9.5px] leading-tight text-[var(--text-tertiary)]">
            Educational information from simulated data. Not investment advice.
          </p>
          <Button size="xs" variant="ghost" onClick={clearActive} leftIcon={<Trash2 className="h-2.5 w-2.5" />}>
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
