'use client';

/**
 * User profile — identity, role capabilities and an activity summary derived
 * from the user's actual workspace state.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bell,
  Briefcase,
  Camera,
  CandlestickChart,
  Check,
  FileText,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { UserProfile, UserRole } from '@/types/app';
import { COUNTRY_FLAGS, COUNTRY_NAMES } from '@/lib/market/universe';
import { valuePortfolio } from '@/lib/market/portfolio';
import { useAuthStore, ROLE_LABELS, ROLE_DESCRIPTIONS, ROLE_PERMISSIONS } from '@/lib/store/auth';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useChatStore } from '@/lib/store/chat';
import { useUiStore } from '@/lib/store/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils/cn';
import { SUPPORTED_CURRENCIES } from '@/lib/constants';
import { formatDate, formatPercent, formatPrice, initials } from '@/lib/utils/format';

const PERMISSION_LABELS: Record<string, string> = {
  'portfolio:read': 'View portfolios',
  'portfolio:write': 'Create and edit portfolios',
  'watchlist:write': 'Manage watchlists',
  'reports:generate': 'Generate reports',
  'reports:advanced': 'Advanced report sections',
  'screener:advanced': 'Advanced screener filters',
  'trading:paper': 'Paper trading simulator',
  'alerts:write': 'Create alerts',
  'ai:assistant': 'FinSphere AI assistant',
  'admin:panel': 'Administrator console',
  'admin:users': 'User management',
  'admin:content': 'Content management',
};

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const toast = useUiStore((s) => s.toast);

  const watchlists = useWorkspaceStore((s) => s.watchlists);
  const portfolios = useWorkspaceStore((s) => s.portfolios);
  const alerts = useWorkspaceStore((s) => s.alerts);
  const reports = useWorkspaceStore((s) => s.reports);
  const paperAccount = useWorkspaceStore((s) => s.paperAccount);
  const savedArticleIds = useWorkspaceStore((s) => s.savedArticleIds);
  const sessions = useChatStore((s) => s.sessions);

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [country, setCountry] = useState(user?.country ?? 'US');
  const [currency, setCurrency] = useState(user?.preferredCurrency ?? 'USD');
  const [market, setMarket] = useState(user?.preferredMarket ?? 'GLOBAL');
  const [saved, setSaved] = useState(false);

  const summary = useMemo(() => {
    const p = portfolios[0];
    return p ? valuePortfolio(p) : null;
  }, [portfolios]);

  const stats = useMemo(
    () => ({
      watchlists: watchlists.length,
      instruments: new Set(watchlists.flatMap((w) => w.items.map((i) => i.symbol))).size,
      portfolios: portfolios.length,
      holdings: summary?.holdings.length ?? 0,
      alerts: alerts.length,
      activeAlerts: alerts.filter((a) => a.status === 'active').length,
      reports: reports.length,
      trades: paperAccount?.closedTrades.length ?? 0,
      conversations: sessions.length,
      savedArticles: savedArticleIds.length,
    }),
    [watchlists, portfolios, summary, alerts, reports, paperAccount, sessions, savedArticleIds],
  );

  if (!user) return null;

  function handleSave() {
    updateProfile({
      fullName: fullName.trim() || user!.fullName,
      phone: phone.trim() || null,
      country: country as UserProfile['country'],
      preferredCurrency: currency,
      preferredMarket: market as 'US' | 'IN' | 'GLOBAL',
    });
    setSaved(true);
    toast({ title: 'Profile updated', variant: 'success' });
    setTimeout(() => setSaved(false), 2200);
  }

  const permissions = ROLE_PERMISSIONS[user.role];

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your identity, role capabilities and platform activity."
        showDemoBadge={false}
        actions={
          <Button size="md" variant="primary" onClick={handleSave} leftIcon={saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}>
            {saved ? 'Saved' : 'Save changes'}
          </Button>
        }
      />

      <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          {/* Identity */}
          <Panel title="Identity">
            <div className="flex flex-wrap items-start gap-4">
              <div className="relative">
                <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-[var(--accent)] text-[26px] font-bold text-[#12141a]">
                  {initials(user.fullName)}
                </div>
                <button
                  type="button"
                  onClick={() => toast({ title: 'Photo upload', description: 'Avatar upload is disabled in Demo Mode.', variant: 'info' })}
                  aria-label="Change profile photo"
                  className="absolute -bottom-1 -right-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                >
                  <Camera className="h-3 w-3" aria-hidden />
                </button>
              </div>

              <div className="grid min-w-[280px] flex-1 gap-3 sm:grid-cols-2">
                <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                <Input label="Email address" value={user.email} disabled hint="Email cannot be changed in Demo Mode." leftIcon={<Mail className="h-3.5 w-3.5" />} />
                <Input label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 000 0000" leftIcon={<Phone className="h-3.5 w-3.5" />} />
                <Select
                  label="Country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value as typeof country)}
                  options={(['US', 'IN', 'GB', 'DE', 'FR', 'JP', 'CA', 'AU'] as const).map((c) => ({
                    value: c,
                    label: `${COUNTRY_FLAGS[c]} ${COUNTRY_NAMES[c]}`,
                  }))}
                />
                <Select
                  label="Preferred currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  options={SUPPORTED_CURRENCIES.map((c) => ({ value: c.code, label: `${c.symbol} ${c.label}` }))}
                />
                <Select
                  label="Preferred market"
                  value={market}
                  onChange={(e) => setMarket(e.target.value as typeof market)}
                  options={[
                    { value: 'GLOBAL', label: 'Global' },
                    { value: 'US', label: 'United States' },
                    { value: 'IN', label: 'India' },
                  ]}
                />
              </div>
            </div>
          </Panel>

          {/* Role and permissions */}
          <Panel title="Role & Permissions" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
            <div className="mb-3 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold text-[var(--accent)]">{ROLE_LABELS[user.role]}</span>
                <Badge tone="accent">{permissions.length} capabilities</Badge>
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                {ROLE_DESCRIPTIONS[user.role]}
              </p>
            </div>

            <p className="label-xs mb-2">Granted capabilities</p>
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {Object.keys(PERMISSION_LABELS).map((p) => {
                const granted = permissions.includes(p as (typeof permissions)[number]);
                return (
                  <div
                    key={p}
                    className={cn(
                      'flex items-center gap-1.5 rounded border px-2 py-1.5 text-[11px]',
                      granted
                        ? 'border-[color-mix(in_srgb,var(--up)_28%,transparent)] bg-up-soft text-[var(--text-secondary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-tertiary)] opacity-55',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm',
                        granted ? 'bg-[var(--up)]' : 'bg-[var(--border-strong)]',
                      )}
                    >
                      {granted && <Check className="h-2.5 w-2.5 text-black" aria-hidden />}
                    </span>
                    {PERMISSION_LABELS[p]}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
              <p className="label-xs mb-2">Switch role (demo)</p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      updateProfile({ role: r });
                      toast({ title: `Role switched to ${ROLE_LABELS[r]}`, description: 'Navigation and capabilities update immediately.', variant: 'success' });
                    }}
                    className={cn(
                      'rounded border px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                      user.role === r
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-default)] text-[var(--text-tertiary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[10.5px] text-[var(--text-tertiary)]">
                Role switching is enabled in this demonstration so every access level can be explored. In a
                production deployment this would be restricted to administrators.
              </p>
            </div>
          </Panel>
        </div>

        {/* Activity */}
        <aside className="space-y-3">
          <Panel title="Account Summary">
            <dl className="space-y-2 text-[11.5px]">
              <SummaryRow label="Account type" value={user.isDemo ? 'Demo account' : 'Registered'} />
              <SummaryRow label="Status" value={user.status} />
              <SummaryRow label="Member since" value={formatDate(user.createdAt)} />
              <SummaryRow label="Language" value={user.language} />
              <SummaryRow label="Theme" value={user.theme} />
              <SummaryRow label="Location" value={`${COUNTRY_FLAGS[user.country]} ${COUNTRY_NAMES[user.country]}`} />
            </dl>
          </Panel>

          <Panel title="Activity" icon={<Activity className="h-3.5 w-3.5" />}>
            <div className="grid grid-cols-2 gap-2">
              <ActivityTile icon={<Star className="h-3 w-3" />} label="Watchlists" value={stats.watchlists} sub={`${stats.instruments} instruments`} href="/watchlists" />
              <ActivityTile icon={<Briefcase className="h-3 w-3" />} label="Portfolios" value={stats.portfolios} sub={`${stats.holdings} holdings`} href="/portfolio" />
              <ActivityTile icon={<Bell className="h-3 w-3" />} label="Alerts" value={stats.alerts} sub={`${stats.activeAlerts} active`} href="/alerts" />
              <ActivityTile icon={<FileText className="h-3 w-3" />} label="Reports" value={stats.reports} sub="generated" href="/reports" />
              <ActivityTile icon={<CandlestickChart className="h-3 w-3" />} label="Paper Trades" value={stats.trades} sub="closed" href="/trading" />
              <ActivityTile icon={<Activity className="h-3 w-3" />} label="AI Chats" value={stats.conversations} sub={`${stats.savedArticles} saved articles`} href="/assistant" />
            </div>
          </Panel>

          {summary && (
            <Panel title="Portfolio Snapshot">
              <dl className="space-y-2 text-[11.5px]">
                <SummaryRow label="Total value" value={formatPrice(summary.totalValue, summary.baseCurrency)} />
                <SummaryRow
                  label="Total return"
                  value={formatPercent(summary.totalPLPercent)}
                  tone={summary.totalPL >= 0 ? 'up' : 'down'}
                />
                <SummaryRow label="Positions" value={String(summary.holdings.length)} />
                <SummaryRow label="Risk score" value={`${summary.riskScore}/100`} tone={summary.riskScore > 60 ? 'down' : 'up'} />
              </dl>
              <Link href="/portfolio" className="mt-2 inline-block text-[11.5px] font-semibold text-[var(--accent)] hover:underline">
                Open portfolio →
              </Link>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}

function SummaryRow({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-[var(--text-tertiary)]">{label}</dt>
      <dd className={cn('font-medium capitalize', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </dd>
    </div>
  );
}

function ActivityTile({
  icon,
  label,
  value,
  sub,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  sub: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5 transition-colors hover:border-[var(--accent-border)]"
    >
      <span className="flex items-center gap-1.5 text-[var(--text-tertiary)]">
        {icon}
        <span className="label-xs">{label}</span>
      </span>
      <p className="num mt-1 text-[18px] font-bold text-[var(--text-primary)]">{value}</p>
      <p className="truncate text-[9.5px] text-[var(--text-tertiary)]">{sub}</p>
    </Link>
  );
}
