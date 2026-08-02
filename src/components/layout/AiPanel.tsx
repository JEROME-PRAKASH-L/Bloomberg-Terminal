'use client';

import Link from 'next/link';
import { ExternalLink, Plus, Sparkles, X } from 'lucide-react';
import { useUiStore } from '@/lib/store/ui';
import { useChatStore } from '@/lib/store/chat';
import { ChatView } from '@/components/ai/ChatView';
import { Badge } from '@/components/ui/Badge';

/** Right-hand FinSphere AI rail. Shares the conversation store with /assistant. */
export function AiPanel() {
  const open = useUiStore((s) => s.aiPanelOpen);
  const toggle = useUiStore((s) => s.toggleAiPanel);
  const newSession = useChatStore((s) => s.newSession);

  if (!open) return null;

  return (
    <aside className="hidden w-[330px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)] md:flex">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-2.5">
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden />
          <h2 className="text-[12px] font-semibold">FinSphere AI</h2>
          <Badge tone="accent" className="px-1 py-0 text-[8px]">Beta</Badge>
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={newSession}
            aria-label="New conversation"
            title="New conversation"
            className="rounded p-1 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
          </button>
          <Link
            href="/assistant"
            aria-label="Open full assistant"
            title="Open full assistant"
            className="rounded p-1 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ExternalLink className="h-3 w-3" aria-hidden />
          </Link>
          <button
            type="button"
            onClick={toggle}
            aria-label="Close assistant panel"
            className="rounded p-1 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>
      <ChatView compact />
    </aside>
  );
}
