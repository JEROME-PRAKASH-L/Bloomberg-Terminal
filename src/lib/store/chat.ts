'use client';

/**
 * FinSphere AI conversation store.
 *
 * Sessions persist to localStorage so the assistant keeps its history across
 * reloads. Responses are produced synchronously by the analysis engine and then
 * revealed with a typing animation driven by `streamingId`.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ChatMessage, ChatSession } from '@/types/app';
import { askFinSphereAI, type AiContext } from '@/lib/ai/engine';
import { uid, DEMO_USER_ID } from '@/lib/demo/seed';

const GREETING: ChatMessage = {
  id: 'msg-greeting',
  role: 'assistant',
  content:
    "I'm **FinSphere AI**, your market analysis assistant. I read the live terminal state — quotes, technicals, fundamentals, your portfolio and the news feed — and answer in plain language.\n\nTry asking about today's movers, a specific instrument, your portfolio's risk profile, or an unfamiliar metric.\n\n*All information is educational and derived from simulated market data. This is not investment advice.*",
  createdAt: 0,
  intent: 'greeting',
};

export interface ChatState {
  sessions: ChatSession[];
  activeSessionId: string | null;
  /** Message id currently being revealed by the typing animation. */
  streamingId: string | null;
  thinking: boolean;

  ensureSession: () => string;
  newSession: () => string;
  selectSession: (id: string) => void;
  deleteSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;
  send: (content: string, ctx: AiContext) => void;
  clearActive: () => void;
  toggleSaved: (messageId: string) => void;
  finishStreaming: () => void;
  activeMessages: () => ChatMessage[];
}

function titleFrom(content: string): string {
  const clean = content.trim().replace(/\s+/g, ' ');
  return clean.length > 42 ? `${clean.slice(0, 41)}…` : clean || 'New conversation';
}

function freshSession(): ChatSession {
  return {
    id: uid('chat'),
    userId: DEMO_USER_ID,
    title: 'New conversation',
    messages: [{ ...GREETING, createdAt: Date.now() }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,
      streamingId: null,
      thinking: false,

      ensureSession() {
        const { activeSessionId, sessions } = get();
        if (activeSessionId && sessions.some((s) => s.id === activeSessionId)) return activeSessionId;
        if (sessions.length) {
          set({ activeSessionId: sessions[0].id });
          return sessions[0].id;
        }
        const session = freshSession();
        set({ sessions: [session], activeSessionId: session.id });
        return session.id;
      },

      newSession() {
        const session = freshSession();
        set((s) => ({ sessions: [session, ...s.sessions].slice(0, 30), activeSessionId: session.id }));
        return session.id;
      },

      selectSession(id) {
        set({ activeSessionId: id });
      },

      deleteSession(id) {
        set((s) => {
          const sessions = s.sessions.filter((x) => x.id !== id);
          return {
            sessions,
            activeSessionId: s.activeSessionId === id ? (sessions[0]?.id ?? null) : s.activeSessionId,
          };
        });
      },

      renameSession(id, title) {
        set((s) => ({
          sessions: s.sessions.map((x) => (x.id === id ? { ...x, title } : x)),
        }));
      },

      send(content, ctx) {
        const sessionId = get().ensureSession();
        const userMessage: ChatMessage = {
          id: uid('msg'),
          role: 'user',
          content,
          createdAt: Date.now(),
        };

        set((s) => ({
          thinking: true,
          sessions: s.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  title:
                    session.messages.filter((m) => m.role === 'user').length === 0
                      ? titleFrom(content)
                      : session.title,
                  messages: [...session.messages, userMessage],
                  updatedAt: new Date().toISOString(),
                }
              : session,
          ),
        }));

        // Compute synchronously, then reveal with a short deliberate delay so
        // the interface reads as "thinking" rather than instantaneous.
        const response = askFinSphereAI(content, ctx);
        const assistantMessage: ChatMessage = {
          id: uid('msg'),
          role: 'assistant',
          content: response.content,
          createdAt: Date.now(),
          attachments: response.attachments,
          intent: response.intent,
        };

        const delay = Math.min(1100, 320 + response.content.length * 0.55);
        if (typeof window !== 'undefined') {
          window.setTimeout(() => {
            set((s) => ({
              thinking: false,
              streamingId: assistantMessage.id,
              sessions: s.sessions.map((session) =>
                session.id === sessionId
                  ? {
                      ...session,
                      messages: [...session.messages, assistantMessage],
                      updatedAt: new Date().toISOString(),
                    }
                  : session,
              ),
            }));
          }, delay);
        } else {
          set((s) => ({
            thinking: false,
            sessions: s.sessions.map((session) =>
              session.id === sessionId
                ? { ...session, messages: [...session.messages, assistantMessage] }
                : session,
            ),
          }));
        }
      },

      clearActive() {
        const id = get().activeSessionId;
        if (!id) return;
        set((s) => ({
          sessions: s.sessions.map((session) =>
            session.id === id
              ? { ...session, title: 'New conversation', messages: [{ ...GREETING, createdAt: Date.now() }] }
              : session,
          ),
          streamingId: null,
          thinking: false,
        }));
      },

      toggleSaved(messageId) {
        set((s) => ({
          sessions: s.sessions.map((session) => ({
            ...session,
            messages: session.messages.map((m) =>
              m.id === messageId ? { ...m, saved: !m.saved } : m,
            ),
          })),
        }));
      },

      finishStreaming() {
        set({ streamingId: null });
      },

      activeMessages() {
        const { sessions, activeSessionId } = get();
        return sessions.find((s) => s.id === activeSessionId)?.messages ?? [];
      },
    }),
    {
      name: 'finsphere.chat',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ sessions: s.sessions, activeSessionId: s.activeSessionId }),
    },
  ),
);
