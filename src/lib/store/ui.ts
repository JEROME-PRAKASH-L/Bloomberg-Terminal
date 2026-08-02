'use client';

/**
 * UI shell store: theme, chrome visibility, command palette, toasts and modals.
 * Kept separate from workspace data so panel toggles never invalidate market
 * or portfolio selectors.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type Theme = 'dark' | 'light';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info' | 'warning';
  duration: number;
  action?: { label: string; href: string };
}

export interface UiState {
  theme: Theme;
  sidebarCollapsed: boolean;
  newsPanelOpen: boolean;
  aiPanelOpen: boolean;
  tickerVisible: boolean;
  commandOpen: boolean;
  notificationsOpen: boolean;
  mobileNavOpen: boolean;
  compactTables: boolean;
  toasts: Toast[];
  /** Global "shortcuts help" overlay. */
  shortcutsOpen: boolean;

  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (v: boolean) => void;
  toggleNewsPanel: () => void;
  toggleAiPanel: () => void;
  setAiPanelOpen: (v: boolean) => void;
  toggleTicker: () => void;
  setCommandOpen: (v: boolean) => void;
  setNotificationsOpen: (v: boolean) => void;
  setMobileNavOpen: (v: boolean) => void;
  toggleCompactTables: () => void;
  setShortcutsOpen: (v: boolean) => void;

  toast: (t: Omit<Toast, 'id' | 'duration'> & { duration?: number }) => void;
  dismissToast: (id: string) => void;
}

let toastSeq = 0;

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      sidebarCollapsed: false,
      newsPanelOpen: true,
      aiPanelOpen: false,
      tickerVisible: true,
      commandOpen: false,
      notificationsOpen: false,
      mobileNavOpen: false,
      compactTables: false,
      toasts: [],
      shortcutsOpen: false,

      setTheme(theme) {
        set({ theme });
        applyTheme(theme);
      },

      toggleTheme() {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme: next });
        applyTheme(next);
      },

      toggleSidebar() {
        set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed }));
      },
      setSidebarCollapsed(v) {
        set({ sidebarCollapsed: v });
      },
      toggleNewsPanel() {
        set((s) => ({ newsPanelOpen: !s.newsPanelOpen, aiPanelOpen: false }));
      },
      toggleAiPanel() {
        set((s) => ({ aiPanelOpen: !s.aiPanelOpen, newsPanelOpen: false }));
      },
      setAiPanelOpen(v) {
        set({ aiPanelOpen: v, newsPanelOpen: v ? false : get().newsPanelOpen });
      },
      toggleTicker() {
        set((s) => ({ tickerVisible: !s.tickerVisible }));
      },
      setCommandOpen(v) {
        set({ commandOpen: v });
      },
      setNotificationsOpen(v) {
        set({ notificationsOpen: v });
      },
      setMobileNavOpen(v) {
        set({ mobileNavOpen: v });
      },
      toggleCompactTables() {
        set((s) => ({ compactTables: !s.compactTables }));
      },
      setShortcutsOpen(v) {
        set({ shortcutsOpen: v });
      },

      toast(t) {
        toastSeq += 1;
        const id = `toast-${Date.now()}-${toastSeq}`;
        const toast: Toast = { duration: 4200, ...t, id };
        set((s) => ({ toasts: [...s.toasts, toast].slice(-4) }));
        if (typeof window !== 'undefined') {
          window.setTimeout(() => get().dismissToast(id), toast.duration);
        }
      },

      dismissToast(id) {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },
    }),
    {
      name: 'finsphere.ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        newsPanelOpen: s.newsPanelOpen,
        tickerVisible: s.tickerVisible,
        compactTables: s.compactTables,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.theme);
      },
    },
  ),
);

/** Reflect the theme onto <html> so CSS custom properties switch. */
export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('light', theme === 'light');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}
