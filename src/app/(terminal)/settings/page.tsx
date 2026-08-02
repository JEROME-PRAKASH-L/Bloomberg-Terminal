'use client';

/**
 * Settings — appearance, dashboard behaviour, data refresh, notifications,
 * security and account management. Every control writes through to the store
 * that actually governs the behaviour.
 */

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Bell,
  Database,
  Download,
  KeyRound,
  Layout,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Trash2,
  Type,
} from 'lucide-react';
import type { Timeframe } from '@/types/market';
import { useAuthStore } from '@/lib/store/auth';
import { useUiStore } from '@/lib/store/ui';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useChatStore } from '@/lib/store/chat';
import { useTickerStore } from '@/lib/store/ticker';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select, Toggle } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { downloadBlob, exportFilename } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { SUPPORTED_CURRENCIES, SUPPORTED_LANGUAGES } from '@/lib/constants';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-[12px] text-[var(--text-tertiary)]">Loading settings…</div>}>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsContent() {
  const params = useSearchParams();
  const router = useRouter();

  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const updatePassword = useAuthStore((s) => s.updatePassword);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const demoMode = useAuthStore((s) => s.demoMode);

  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const tickerVisible = useUiStore((s) => s.tickerVisible);
  const toggleTicker = useUiStore((s) => s.toggleTicker);
  const newsPanelOpen = useUiStore((s) => s.newsPanelOpen);
  const toggleNewsPanel = useUiStore((s) => s.toggleNewsPanel);
  const compactTables = useUiStore((s) => s.compactTables);
  const toggleCompactTables = useUiStore((s) => s.toggleCompactTables);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useUiStore((s) => s.setSidebarCollapsed);
  const toast = useUiStore((s) => s.toast);

  const resetWorkspace = useWorkspaceStore((s) => s.resetWorkspace);
  const intervalMs = useTickerStore((s) => s.intervalMs);
  const setIntervalMs = useTickerStore((s) => s.setIntervalMs);

  const [tab, setTab] = useState(params.get('tab') ?? 'appearance');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!user) return null;
  const prefs = user.dashboardPreferences;
  const notif = user.notificationPreferences;

  function exportData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: user,
      workspace: useWorkspaceStore.getState(),
      conversations: useChatStore.getState().sessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    downloadBlob(exportFilename('account-data', 'json'), blob);
    toast({ title: 'Data exported', description: 'A JSON archive of your workspace has been downloaded.', variant: 'success' });
  }

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Appearance, workspace behaviour, data refresh, notifications and account management."
        showDemoBadge={false}
      >
        <Tabs
          items={[
            { id: 'appearance', label: 'Appearance', icon: <Palette className="h-3 w-3" /> },
            { id: 'dashboard', label: 'Dashboard', icon: <Layout className="h-3 w-3" /> },
            { id: 'data', label: 'Data', icon: <Database className="h-3 w-3" /> },
            { id: 'notifications', label: 'Notifications', icon: <Bell className="h-3 w-3" /> },
            { id: 'security', label: 'Security', icon: <KeyRound className="h-3 w-3" /> },
          ]}
          active={tab}
          onChange={setTab}
          layoutId="settings-tabs"
        />
      </PageHeader>

      <div className="max-w-3xl space-y-3 p-3 sm:p-4">
        {tab === 'appearance' && (
          <>
            <Panel title="Theme" icon={<Palette className="h-3.5 w-3.5" />}>
              <p className="mb-3 text-[11.5px] text-[var(--text-tertiary)]">
                The terminal defaults to a dark theme, which is what most trading desks use. A light theme is
                available for print-oriented and high-ambient-light environments.
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {(
                  [
                    { id: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" />, description: 'Default terminal appearance' },
                    { id: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" />, description: 'High ambient light and print' },
                    { id: 'system', label: 'System', icon: <Monitor className="h-3.5 w-3.5" />, description: 'Follow your OS preference' },
                  ] as const
                ).map((opt) => {
                  const active = opt.id === 'system' ? user.theme === 'system' : theme === opt.id && user.theme !== 'system';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (opt.id === 'system') {
                          const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                          setTheme(prefersDark ? 'dark' : 'light');
                          updateProfile({ theme: 'system' });
                        } else {
                          setTheme(opt.id);
                          updateProfile({ theme: opt.id });
                        }
                        toast({ title: `${opt.label} theme applied`, variant: 'success' });
                      }}
                      className={cn(
                        'rounded border p-3 text-left transition-colors',
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-panel-2)] hover:border-[var(--border-strong)]',
                      )}
                    >
                      <span className={cn('flex items-center gap-1.5', active ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]')}>
                        {opt.icon}
                        <span className="text-[12.5px] font-semibold">{opt.label}</span>
                      </span>
                      <span className="mt-1 block text-[10.5px] text-[var(--text-tertiary)]">{opt.description}</span>
                    </button>
                  );
                })}
              </div>
            </Panel>

            <Panel title="Language & Region" icon={<Type className="h-3.5 w-3.5" />}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Interface language"
                  value={user.language}
                  onChange={(e) => {
                    updateProfile({ language: e.target.value });
                    toast({ title: 'Language preference saved', description: 'Full localisation is planned for a future release.', variant: 'info' });
                  }}
                  options={SUPPORTED_LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
                />
                <Select
                  label="Display currency"
                  value={user.preferredCurrency}
                  onChange={(e) => updateProfile({ preferredCurrency: e.target.value })}
                  options={SUPPORTED_CURRENCIES.map((c) => ({ value: c.code, label: `${c.symbol} ${c.label}` }))}
                />
                <Select
                  label="Number format"
                  value={prefs.numberFormat}
                  onChange={(e) =>
                    updateProfile({ dashboardPreferences: { ...prefs, numberFormat: e.target.value as 'international' | 'indian' } })
                  }
                  options={[
                    { value: 'international', label: 'International (K / M / B / T)' },
                    { value: 'indian', label: 'Indian (K / Lakh / Crore)' },
                  ]}
                  hint="Affects compact figures in tables and reports."
                />
              </div>
            </Panel>
          </>
        )}

        {tab === 'dashboard' && (
          <>
            <Panel title="Layout" icon={<Layout className="h-3.5 w-3.5" />}>
              <div className="space-y-4">
                <Toggle
                  label="Show market ticker"
                  description="The scrolling price tape at the bottom of the terminal."
                  checked={tickerVisible}
                  onChange={() => toggleTicker()}
                />
                <Toggle
                  label="Show news panel"
                  description="The right-hand market news rail on wide screens."
                  checked={newsPanelOpen}
                  onChange={() => toggleNewsPanel()}
                />
                <Toggle
                  label="Collapse sidebar by default"
                  description="Start with the navigation rail in its narrow icon-only state."
                  checked={sidebarCollapsed}
                  onChange={setSidebarCollapsed}
                />
                <Toggle
                  label="Compact table rows"
                  description="Reduce row height to fit more instruments on screen."
                  checked={compactTables}
                  onChange={() => toggleCompactTables()}
                />
              </div>
            </Panel>

            <Panel title="Defaults">
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Default chart timeframe"
                  value={prefs.defaultTimeframe}
                  onChange={(e) =>
                    updateProfile({ dashboardPreferences: { ...prefs, defaultTimeframe: e.target.value as Timeframe } })
                  }
                  options={['1D', '5D', '1M', '3M', '6M', 'YTD', '1Y', '5Y'].map((t) => ({ value: t, label: t }))}
                />
                <Select
                  label="Preferred market"
                  value={user.preferredMarket}
                  onChange={(e) => updateProfile({ preferredMarket: e.target.value as 'US' | 'IN' | 'GLOBAL' })}
                  options={[
                    { value: 'GLOBAL', label: 'Global' },
                    { value: 'US', label: 'United States' },
                    { value: 'IN', label: 'India' },
                  ]}
                  hint="Controls the default region on the market overview."
                />
              </div>
            </Panel>

            <Panel title="Reset Workspace" icon={<RotateCcw className="h-3.5 w-3.5" />}>
              <p className="mb-3 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
                Restores watchlists, the demo portfolio, alerts, notifications, saved screens, the paper-trading
                account and the default dashboard layout to their initial state. Your profile and theme are
                preserved.
              </p>
              <Button variant="secondary" onClick={() => setResetOpen(true)} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
                Reset workspace to demo defaults
              </Button>
            </Panel>
          </>
        )}

        {tab === 'data' && (
          <>
            <Panel title="Data Refresh" icon={<Database className="h-3.5 w-3.5" />}>
              <p className="mb-3 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
                Controls how often the live price simulator ticks. A shorter interval feels more responsive; a
                longer one reduces CPU use, which matters on battery-powered devices.
              </p>
              <Select
                label="Tick interval"
                value={String(intervalMs)}
                onChange={(e) => {
                  const ms = Number(e.target.value);
                  setIntervalMs(ms);
                  updateProfile({ dashboardPreferences: { ...prefs, refreshIntervalMs: ms } });
                  toast({ title: 'Refresh interval updated', description: `Prices now update every ${ms / 1000} seconds.`, variant: 'success' });
                }}
                options={[
                  { value: '1000', label: 'Every 1 second — fastest' },
                  { value: '2500', label: 'Every 2.5 seconds — default' },
                  { value: '5000', label: 'Every 5 seconds' },
                  { value: '10000', label: 'Every 10 seconds — battery saver' },
                  { value: '30000', label: 'Every 30 seconds' },
                ]}
              />
            </Panel>

            <Panel title="Storage & Backend">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-4 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3">
                  <div>
                    <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      {demoMode || !isSupabaseConfigured() ? 'Demo Mode (local storage)' : 'Supabase (cloud)'}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
                      {demoMode || !isSupabaseConfigured()
                        ? 'Your watchlists, portfolios, alerts and conversations are stored in this browser only. Nothing leaves your device. Add Supabase credentials to enable cloud sync.'
                        : 'Your data is stored in Postgres with row-level security, so only you can read and write your records.'}
                    </p>
                  </div>
                  <Badge tone={demoMode || !isSupabaseConfigured() ? 'warning' : 'up'} className="shrink-0">
                    {demoMode || !isSupabaseConfigured() ? 'Local' : 'Cloud'}
                  </Badge>
                </div>

                <Button variant="secondary" onClick={exportData} leftIcon={<Download className="h-3.5 w-3.5" />}>
                  Export all my data (JSON)
                </Button>
              </div>
            </Panel>

            <Panel title="Market Data Source">
              <div className="space-y-2 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
                <p>
                  All market data on this platform is generated by a deterministic simulation engine seeded
                  from <code className="rounded bg-[var(--bg-elevated)] px-1 text-[var(--accent)]">NEXT_PUBLIC_MARKET_SEED</code>.
                  Prices, fundamentals, news and economic figures are modelled on well-known instruments but do
                  not represent real market conditions.
                </p>
                <p>
                  The data layer is provider-agnostic: the API routes under{' '}
                  <code className="rounded bg-[var(--bg-elevated)] px-1 text-[var(--accent)]">/api/market</code> return the
                  same shapes a live feed would, so connecting a real provider is a single-module change.
                </p>
              </div>
            </Panel>
          </>
        )}

        {tab === 'notifications' && (
          <Panel title="Notification Preferences" icon={<Bell className="h-3.5 w-3.5" />}>
            <div className="space-y-4">
              {(
                [
                  ['priceAlerts', 'Price alerts', 'Notify when an instrument crosses a threshold you set.'],
                  ['newsAlerts', 'News alerts', 'Notify when significant news breaks on instruments you follow.'],
                  ['earningsAlerts', 'Earnings alerts', 'Notify ahead of results for instruments you track.'],
                  ['portfolioAlerts', 'Portfolio alerts', 'Daily valuation summaries and material P&L moves.'],
                  ['economicEvents', 'Economic events', 'High-impact macro releases.'],
                ] as const
              ).map(([key, label, description]) => (
                <Toggle
                  key={key}
                  label={label}
                  description={description}
                  checked={notif[key]}
                  onChange={(v) => updateProfile({ notificationPreferences: { ...notif, [key]: v } })}
                />
              ))}

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <p className="label-xs mb-3">Delivery</p>
                <div className="space-y-3">
                  <Toggle label="In-app push" description="Toast plus an entry in the notification centre." checked={notif.push} onChange={(v) => updateProfile({ notificationPreferences: { ...notif, push: v } })} />
                  <Toggle label="Email" description="Send a copy to your registered address." checked={notif.email} onChange={(v) => updateProfile({ notificationPreferences: { ...notif, email: v } })} />
                </div>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <Select
                  label="Digest frequency"
                  value={notif.digestFrequency}
                  onChange={(e) =>
                    updateProfile({ notificationPreferences: { ...notif, digestFrequency: e.target.value as typeof notif.digestFrequency } })
                  }
                  options={[
                    { value: 'realtime', label: 'Real time' },
                    { value: 'hourly', label: 'Hourly summary' },
                    { value: 'daily', label: 'Daily digest' },
                    { value: 'off', label: 'Off' },
                  ]}
                />
              </div>
            </div>
          </Panel>
        )}

        {tab === 'security' && (
          <>
            <Panel title="Password" icon={<KeyRound className="h-3.5 w-3.5" />}>
              <p className="mb-3 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
                {demoMode
                  ? 'In Demo Mode credentials are held locally in your browser and are never transmitted. This flow demonstrates the interaction; it is not a production credential store.'
                  : 'Passwords are managed by Supabase Auth using industry-standard hashing. FinSphere Pro never sees your password.'}
              </p>
              <Button variant="secondary" onClick={() => setPasswordOpen(true)} leftIcon={<KeyRound className="h-3.5 w-3.5" />}>
                Change password
              </Button>
            </Panel>

            <Panel title="Sessions">
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">Current session</p>
                    <p className="mt-0.5 text-[10.5px] text-[var(--text-tertiary)]">
                      This browser · {user.email}
                    </p>
                  </div>
                  <Badge tone="up" dot>Active</Badge>
                </div>
              </div>
            </Panel>

            <Panel title="Danger Zone" className="border-[color-mix(in_srgb,var(--down)_32%,transparent)]">
              <div className="flex items-start gap-2.5 rounded border border-[color-mix(in_srgb,var(--down)_32%,transparent)] bg-down-soft p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--down)]" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">Delete account</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
                    Permanently removes your profile and all associated workspace data. This cannot be undone.
                    Export your data first if you want to keep a copy.
                  </p>
                  <Button size="sm" variant="danger" className="mt-2" onClick={() => setDeleteOpen(true)} leftIcon={<Trash2 className="h-3 w-3" />}>
                    Delete my account
                  </Button>
                </div>
              </div>
            </Panel>
          </>
        )}
      </div>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} onSubmit={updatePassword} />

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetWorkspace();
          toast({ title: 'Workspace reset', description: 'Demo data has been restored.', variant: 'success' });
        }}
        title="Reset workspace?"
        description="All watchlists, portfolios, alerts, saved screens and reports will be replaced with the demo defaults."
        confirmLabel="Reset workspace"
        destructive
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          await deleteAccount();
          router.push('/');
        }}
        title="Delete your account?"
        description="Your profile and all workspace data will be permanently removed. This action cannot be undone."
        confirmLabel="Delete permanently"
        destructive
      />
    </>
  );
}

function ChangePasswordModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (current: string, next: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const toast = useUiStore((s) => s.toast);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    if (next.length < 8) return setError('New password must be at least 8 characters.');
    if (next !== confirm) return setError('Passwords do not match.');

    setLoading(true);
    const result = await onSubmit(current, next);
    setLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not update password.');
      return;
    }
    toast({ title: 'Password updated', variant: 'success' });
    setCurrent('');
    setNext('');
    setConfirm('');
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change password"
      size="sm"
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" variant="primary" onClick={submit} loading={loading}>Update password</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input label="Current password" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} data-autofocus />
        <Input label="New password" type="password" value={next} onChange={(e) => setNext(e.target.value)} hint="Minimum 8 characters." />
        <Input label="Confirm new password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && <p className="text-[11.5px] text-[var(--down)]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
