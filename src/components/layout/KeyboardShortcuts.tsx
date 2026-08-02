'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUiStore } from '@/lib/store/ui';
import { NAV_SHORTCUTS, SHORTCUTS } from '@/lib/constants';
import { Modal } from '@/components/ui/Modal';

/** True when focus is in a field, so single-key shortcuts must not fire. */
function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable ||
    el.getAttribute('role') === 'textbox'
  );
}

/**
 * Global keyboard layer. Single-letter navigation is the fastest way through a
 * terminal, so it is enabled everywhere except inside form fields.
 */
export function KeyboardShortcuts() {
  const router = useRouter();
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const commandOpen = useUiStore((s) => s.commandOpen);
  const toggleAiPanel = useUiStore((s) => s.toggleAiPanel);
  const toggleNewsPanel = useUiStore((s) => s.toggleNewsPanel);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);
  const shortcutsOpen = useUiStore((s) => s.shortcutsOpen);
  const setNotificationsOpen = useUiStore((s) => s.setNotificationsOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const meta = e.metaKey || e.ctrlKey;

      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(!commandOpen);
        return;
      }

      if (e.key === 'Escape') {
        setNotificationsOpen(false);
        setMobileNavOpen(false);
        setShortcutsOpen(false);
        return;
      }

      if (isTypingTarget(e.target) || meta || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        setCommandOpen(true);
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      const key = e.key.toLowerCase();
      if (NAV_SHORTCUTS[key]) {
        e.preventDefault();
        router.push(NAV_SHORTCUTS[key]);
        return;
      }
      if (key === 'a') {
        e.preventDefault();
        toggleAiPanel();
      } else if (key === 'f') {
        e.preventDefault();
        toggleNewsPanel();
      } else if (key === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if (key === 'g') {
        e.preventDefault();
        toggleTheme();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    router,
    commandOpen,
    setCommandOpen,
    toggleAiPanel,
    toggleNewsPanel,
    toggleSidebar,
    toggleTheme,
    setShortcutsOpen,
    setNotificationsOpen,
    setMobileNavOpen,
  ]);

  const groups = Array.from(new Set(SHORTCUTS.map((s) => s.group)));

  return (
    <Modal
      open={shortcutsOpen}
      onClose={() => setShortcutsOpen(false)}
      title="Keyboard shortcuts"
      description="Single-key shortcuts work anywhere outside a text field."
      size="lg"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {groups.map((group) => (
          <div key={group}>
            <p className="label-xs mb-2">{group}</p>
            <ul className="space-y-1">
              {SHORTCUTS.filter((s) => s.group === group).map((s) => (
                <li key={s.keys} className="flex items-center justify-between gap-3">
                  <span className="text-[12px] text-[var(--text-secondary)]">{s.label}</span>
                  <kbd className="shrink-0 rounded border border-[var(--border-default)] bg-[var(--bg-panel-2)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-primary)]">
                    {s.keys}
                  </kbd>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
