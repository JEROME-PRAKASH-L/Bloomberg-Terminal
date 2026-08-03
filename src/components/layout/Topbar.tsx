'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Newspaper,
  Search,
  Settings,
  Sparkles,
  Sun,
  User as UserIcon,
  Keyboard,
} from 'lucide-react';
import { useUiStore } from '@/lib/store/ui';
import { FeedStatusBadge } from '@/components/market/DataSourceBadge';
import { useAuthStore, ROLE_LABELS } from '@/lib/store/auth';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { Button } from '@/components/ui/Button';
import { Dropdown } from '@/components/ui/Dropdown';
import { Badge } from '@/components/ui/Badge';
import { Tooltip } from '@/components/ui/Tooltip';
import { cn } from '@/lib/utils/cn';
import { initials } from '@/lib/utils/format';
import { MarketClocks } from './MarketClocks';
import { NotificationCentre } from './NotificationCentre';
import { BrandMark } from './Sidebar';

export function Topbar() {
  const router = useRouter();
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const theme = useUiStore((s) => s.theme);
  const toggleAiPanel = useUiStore((s) => s.toggleAiPanel);
  const toggleNewsPanel = useUiStore((s) => s.toggleNewsPanel);
  const aiPanelOpen = useUiStore((s) => s.aiPanelOpen);
  const newsPanelOpen = useUiStore((s) => s.newsPanelOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const setNotificationsOpen = useUiStore((s) => s.setNotificationsOpen);
  const notificationsOpen = useUiStore((s) => s.notificationsOpen);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);

  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const unread = useWorkspaceStore((s) => s.notifications.filter((n) => !n.read).length);

  async function handleSignOut() {
    await signOut();
    router.push('/login');
  }

  return (
    <header className="relative z-40 flex h-11 shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 sm:px-3">
      <button
        type="button"
        onClick={() => setMobileNavOpen(true)}
        aria-label="Open navigation"
        className="rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] lg:hidden"
      >
        <Menu className="h-4 w-4" aria-hidden />
      </button>

      <Link href="/dashboard" className="lg:hidden" aria-label="FinSphere Pro">
        <BrandMark compact />
      </Link>

      {/* Command bar trigger */}
      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        className={cn(
          'group flex h-7 min-w-0 flex-1 items-center gap-2 rounded border border-[var(--border-default)]',
          'bg-[var(--bg-input)] px-2.5 text-left transition-colors',
          'hover:border-[var(--accent-border)] focus-visible:border-[var(--accent-border)]',
          'max-w-[420px]',
        )}
        aria-label="Open search and command bar"
      >
        <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)] transition-colors group-hover:text-[var(--accent)]" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--text-tertiary)]">
          Search instruments, news, commands…
        </span>
        <kbd className="hidden shrink-0 rounded border border-[var(--border-default)] px-1 py-px text-[9.5px] font-medium text-[var(--text-tertiary)] sm:inline-block">
          ⌘K
        </kbd>
      </button>

      <MarketClocks className="hidden xl:flex" />

      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        <FeedStatusBadge className="mr-1 hidden sm:inline-flex" />
        <Tooltip content="News panel (F)">
          <Button
            variant={newsPanelOpen ? 'outline' : 'ghost'}
            size="icon-sm"
            onClick={toggleNewsPanel}
            aria-label="Toggle news panel"
            aria-pressed={newsPanelOpen}
            className="hidden md:inline-flex"
          >
            <Newspaper className="h-4 w-4" aria-hidden />
          </Button>
        </Tooltip>

        <Tooltip content="FinSphere AI (A)">
          <Button
            variant={aiPanelOpen ? 'outline' : 'ghost'}
            size="icon-sm"
            onClick={toggleAiPanel}
            aria-label="Toggle FinSphere AI assistant"
            aria-pressed={aiPanelOpen}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
          </Button>
        </Tooltip>

        <div className="relative">
          <Tooltip content="Notifications">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              aria-expanded={notificationsOpen}
            >
              <Bell className="h-4 w-4" aria-hidden />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--down)] px-[3px] text-[8.5px] font-bold text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Button>
          </Tooltip>
          <NotificationCentre />
        </div>

        <Tooltip content={theme === 'dark' ? 'Light theme (G)' : 'Dark theme (G)'}>
          <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label="Toggle colour theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
          </Button>
        </Tooltip>

        <Dropdown
          label="Account menu"
          trigger={
            <span className="ml-0.5 flex h-7 items-center gap-1.5 rounded px-1 transition-colors hover:bg-[var(--bg-hover)]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[#12141a]">
                {initials(user?.fullName ?? 'Guest')}
              </span>
              <span className="hidden min-w-0 flex-col items-start leading-none sm:flex">
                <span className="max-w-[110px] truncate text-[11.5px] font-medium text-[var(--text-primary)]">
                  {user?.fullName ?? 'Guest'}
                </span>
                <span className="max-w-[110px] truncate text-[9.5px] text-[var(--text-tertiary)]">
                  {user ? ROLE_LABELS[user.role] : 'Not signed in'}
                </span>
              </span>
              <ChevronDown className="h-3 w-3 text-[var(--text-tertiary)]" aria-hidden />
            </span>
          }
          items={[
            {
              id: 'profile',
              label: 'Profile',
              icon: <UserIcon className="h-3.5 w-3.5" />,
              onSelect: () => router.push('/profile'),
            },
            {
              id: 'settings',
              label: 'Settings',
              icon: <Settings className="h-3.5 w-3.5" />,
              onSelect: () => router.push('/settings'),
            },
            {
              id: 'assistant',
              label: 'FinSphere AI',
              icon: <MessageSquareText className="h-3.5 w-3.5" />,
              onSelect: () => router.push('/assistant'),
            },
            {
              id: 'shortcuts',
              label: 'Keyboard shortcuts',
              icon: <Keyboard className="h-3.5 w-3.5" />,
              onSelect: () => setShortcutsOpen(true),
              separatorBefore: true,
            },
            {
              id: 'signout',
              label: 'Sign out',
              icon: <LogOut className="h-3.5 w-3.5" />,
              onSelect: handleSignOut,
              destructive: true,
              separatorBefore: true,
            },
          ]}
        />
      </div>

      {user?.isDemo && (
        <Badge tone="accent" className="absolute left-1/2 top-full hidden -translate-x-1/2 translate-y-1 2xl:inline-flex">
          Demo Session
        </Badge>
      )}
    </header>
  );
}
