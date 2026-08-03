'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import * as Icons from 'lucide-react';
import { ChevronLeft, X } from 'lucide-react';
import { NAV_GROUPS, APP_NAME } from '@/lib/constants';
import { useUiStore } from '@/lib/store/ui';
import { useAuthStore } from '@/lib/store/auth';
import { cn } from '@/lib/utils/cn';
import { Tooltip } from '@/components/ui/Tooltip';
import { Badge } from '@/components/ui/Badge';

type IconName = keyof typeof Icons;

function NavIcon({ name, className }: { name: string; className?: string }) {
  const Icon = (Icons[name as IconName] ?? Icons.Circle) as React.ComponentType<{
    className?: string;
  }>;
  return <Icon className={className} aria-hidden />;
}

export function BrandMark({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
        <span className="absolute inset-0 rounded-full border-[1.5px] border-[var(--accent)]" />
        <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
      </span>
      {!compact && (
        <span className="text-[13px] font-bold tracking-tight text-[var(--text-primary)]">
          Fin<span className="text-[var(--accent)]">Sphere</span>
          <span className="ml-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-tertiary)]">
            Pro
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * Primary navigation. Collapses to a 52px icon rail with tooltips, and becomes
 * a slide-over drawer below the `lg` breakpoint.
 */
export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const mobileOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileOpen = useUiStore((s) => s.setMobileNavOpen);
  const can = useAuthStore((s) => s.can);
  const user = useAuthStore((s) => s.user);

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === href : pathname.startsWith(href);

  const content = (
    <>
      <div
        className={cn(
          'flex h-11 shrink-0 items-center border-b border-[var(--border-subtle)]',
          collapsed ? 'justify-center px-2' : 'justify-between px-3',
        )}
      >
        <Link href="/dashboard" aria-label={APP_NAME} className="min-w-0">
          <BrandMark compact={collapsed} />
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={toggle}
            aria-label="Collapse sidebar"
            className="hidden rounded p-1 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:block"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="rounded p-1 text-[var(--text-tertiary)] hover:bg-[var(--bg-hover)] lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-1.5 py-2" aria-label="Primary">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => !i.permission || can(i.permission));
          if (!items.length) return null;
          return (
            <div key={group.label} className="mb-3">
              {!collapsed && <p className="label-xs px-2 pb-1">{group.label}</p>}
              <ul className="space-y-[1px]">
                {items.map((item) => {
                  const active = isActive(item.href);
                  const link = (
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center rounded transition-colors',
                        collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-2 py-[6px]',
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active"
                          className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r bg-[var(--accent)]"
                          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                        />
                      )}
                      <NavIcon name={item.icon} className="h-[15px] w-[15px] shrink-0" />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate text-[12.5px]">{item.label}</span>
                          {item.badge && (
                            <Badge tone="accent" className="px-1 py-0 text-[8.5px]">
                              {item.badge}
                            </Badge>
                          )}
                          {item.shortcut && (
                            <kbd className="hidden rounded border border-[var(--border-default)] px-1 text-[9px] text-[var(--text-tertiary)] group-hover:inline-block">
                              {item.shortcut}
                            </kbd>
                          )}
                        </>
                      )}
                    </Link>
                  );

                  return (
                    <li key={item.href}>
                      {collapsed ? (
                        <Tooltip content={item.label} side="right">
                          {link}
                        </Tooltip>
                      ) : (
                        link
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-[var(--border-subtle)] p-2">
        {collapsed ? (
          <button
            type="button"
            onClick={toggle}
            aria-label="Expand sidebar"
            className="flex w-full justify-center rounded p-1.5 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-3.5 w-3.5 rotate-180" aria-hidden />
          </button>
        ) : (
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2">
            <p className="label-xs">Session</p>
            <p className="mt-0.5 truncate text-[11.5px] font-medium text-[var(--text-primary)]">
              {user?.fullName ?? 'Guest'}
            </p>
            <p className="truncate text-[10.5px] text-[var(--text-tertiary)]">
              {user?.isDemo ? 'Demo account' : (user?.email ?? 'Not signed in')}
            </p>
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[52px]' : 'w-[204px]',
        )}
      >
        {content}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-[90] bg-[var(--bg-overlay)] lg:hidden"
              aria-hidden
            />
            <motion.aside
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              className="fixed inset-y-0 left-0 z-[95] flex w-[220px] flex-col border-r border-[var(--border-default)] bg-[var(--bg-panel)] lg:hidden"
              aria-label="Navigation"
            >
              {content}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
