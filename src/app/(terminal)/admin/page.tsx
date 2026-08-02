'use client';

/**
 * Administrator console.
 *
 * Platform analytics, user management, content operations and system activity.
 * Figures are derived from a deterministic operational dataset plus the signed-in
 * user's real workspace state, so the console behaves consistently across loads.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  Ban,
  CheckCircle2,
  Database,
  Eye,
  FileText,
  MessageSquare,
  Newspaper,
  Pencil,
  Search,
  Server,
  ShieldCheck,
  Star,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import type { UserRole } from '@/types/app';
import { AuthGuard } from '@/components/layout/AuthGuard';
import { ASSETS, COUNTRY_FLAGS, COUNTRY_NAMES } from '@/lib/market/universe';
import { getQuote, marketBreadth } from '@/lib/market/quotes';
import { getNewsPool } from '@/lib/market/news';
import { lastTradingDay } from '@/lib/market/series';
import { rngFor } from '@/lib/market/random';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { ROLE_LABELS } from '@/lib/store/auth';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { DataTable } from '@/components/ui/DataTable';
import { Sparkline } from '@/components/charts/Sparkline';
import { ChangePill } from '@/components/market/PriceChange';
import { downloadCsv, exportFilename, toCsv } from '@/lib/export/csv';
import { cn } from '@/lib/utils/cn';
import { formatCompact, formatDate, formatNumber, formatPercent, formatPrice, initials } from '@/lib/utils/format';

const MS_DAY = 86_400_000;

/* -------------------------------------------------------------------------- */
/*                          Operational demo dataset                           */
/* -------------------------------------------------------------------------- */

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'suspended' | 'pending';
  country: keyof typeof COUNTRY_NAMES;
  isDemo: boolean;
  createdAt: string;
  lastSeenAt: string;
  sessions: number;
  reports: number;
  portfolios: number;
}

const FIRST = ['Ananya', 'Rajesh', 'Michael', 'Sarah', 'David', 'Priya', 'James', 'Emily', 'Karthik', 'Laura', 'Daniel', 'Meera', 'Robert', 'Sofia', 'Arjun', 'Hannah', 'Vikram', 'Olivia', 'Thomas', 'Ines'];
const LAST = ['Sharma', 'Whitfield', 'Chen', 'Okafor', 'Ramanathan', 'Bergström', 'Delgado', 'Iyer', 'Novak', 'Fitzgerald', 'Nakamura', 'Kapoor', 'Lindqvist', 'Moreau', 'Bhattacharya', 'Sullivan', 'Adeyemi', 'Rossi'];
const ROLES: UserRole[] = ['investor', 'analyst', 'portfolio_manager', 'admin'];
const COUNTRIES = ['US', 'IN', 'GB', 'DE', 'JP', 'CA', 'AU', 'FR'] as const;

/** Deterministic user directory so the console renders identically each load. */
function buildUsers(count = 64): AdminUser[] {
  const today = lastTradingDay();
  return Array.from({ length: count }, (_, i) => {
    const rng = rngFor('admin-user', i);
    const first = rng.pick(FIRST);
    const last = rng.pick(LAST);
    const role: UserRole = rng.chance(0.04) ? 'admin' : rng.chance(0.2) ? 'portfolio_manager' : rng.chance(0.35) ? 'analyst' : 'investor';
    const isDemo = rng.chance(0.28);
    const created = today - rng.int(1, 420);
    return {
      id: `u_${String(i).padStart(4, '0')}`,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, '')}@${rng.pick(['gmail.com', 'outlook.com', 'meridiancap.com', 'northgate.io', 'proton.me'])}`,
      role,
      status: rng.chance(0.05) ? 'suspended' : rng.chance(0.06) ? 'pending' : 'active',
      country: rng.pick(COUNTRIES),
      isDemo,
      createdAt: new Date(created * MS_DAY).toISOString(),
      lastSeenAt: new Date((today - rng.int(0, 30)) * MS_DAY).toISOString(),
      sessions: rng.int(1, 340),
      reports: rng.int(0, 42),
      portfolios: rng.int(0, 5),
    };
  });
}

interface ActivityEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  at: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
}

function buildActivity(users: AdminUser[], count = 24): ActivityEntry[] {
  const actions: [string, ActivityEntry['severity']][] = [
    ['generated a report', 'success'],
    ['created an alert', 'info'],
    ['added a portfolio holding', 'info'],
    ['ran a screener query', 'info'],
    ['placed a paper trade', 'info'],
    ['exported a watchlist', 'info'],
    ['failed sign-in attempt', 'warning'],
    ['updated notification preferences', 'info'],
    ['created a watchlist', 'info'],
    ['requested a password reset', 'warning'],
    ['account suspended by administrator', 'critical'],
    ['completed registration', 'success'],
  ];

  return Array.from({ length: count }, (_, i) => {
    const rng = rngFor('admin-activity', i);
    const user = rng.pick(users);
    const [action, severity] = rng.pick(actions);
    return {
      id: `act_${i}`,
      actor: user.name,
      action,
      target: rng.pick([...ASSETS.slice(0, 40).map((a) => a.symbol), 'Portfolio', 'Watchlist', 'System']),
      at: new Date(Date.now() - i * rng.int(6, 90) * 60_000).toISOString(),
      severity,
    };
  });
}

interface FeedbackEntry {
  id: string;
  name: string;
  email: string;
  subject: string;
  category: 'support' | 'sales' | 'bug' | 'feature' | 'other';
  status: 'new' | 'in_progress' | 'resolved';
  createdAt: string;
  message: string;
}

function buildFeedback(count = 12): FeedbackEntry[] {
  const subjects: [string, FeedbackEntry['category'], string][] = [
    ['Screener filter for free cash flow yield', 'feature', 'Would it be possible to add FCF yield as a screener criterion? It is the metric our team leads with when sourcing ideas.'],
    ['Chart crosshair disappears at full screen', 'bug', 'When I open a chart in full-screen mode the crosshair readout no longer follows the cursor on ultrawide displays.'],
    ['Institutional pricing enquiry', 'sales', 'We are a twelve-person research team evaluating platforms. Could you share institutional seat pricing and SSO options?'],
    ['Export portfolio to Excel with formulas', 'feature', 'CSV export works well but preserving formulas in an xlsx would save us a reformatting step each week.'],
    ['Cannot reset password on mobile Safari', 'bug', 'The reset link opens but the form does not submit on iOS Safari 17.'],
    ['Add more Indian mid-cap coverage', 'feature', 'Coverage of NSE large-caps is strong. Mid-caps would make the screener far more useful for our mandate.'],
    ['Thank you — using this to teach', 'other', 'I run an undergraduate portfolio management module and have adopted this platform for the practical component. The risk analytics are exactly right for the level.'],
    ['Alert email not received', 'support', 'My price alert triggered in-app but I did not receive the email copy despite having email delivery enabled.'],
    ['Dark theme contrast on projector', 'other', 'The dark theme is beautiful on screen but washes out on a projector. The light theme solves it — worth mentioning in docs.'],
    ['API access for our internal tools', 'sales', 'Do you offer programmatic access? We would like to pull screener results into our internal dashboards.'],
    ['Report generator page count', 'support', 'Is there a limit on the number of instruments in a company analysis report? Ours stops at eight.'],
    ['Heat map sector grouping request', 'feature', 'Could the heat map optionally group by country rather than sector? Useful for our global mandate.'],
  ];

  return subjects.slice(0, count).map(([subject, category, message], i) => {
    const rng = rngFor('admin-feedback', i);
    const first = rng.pick(FIRST);
    const last = rng.pick(LAST);
    return {
      id: `fb_${i}`,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, '')}@example.com`,
      subject,
      category,
      status: i < 3 ? 'new' : i < 7 ? 'in_progress' : 'resolved',
      createdAt: new Date(Date.now() - (i + 1) * rng.int(4, 40) * 3_600_000).toISOString(),
      message,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                                    Page                                     */
/* -------------------------------------------------------------------------- */

export default function AdminPage() {
  return (
    <AuthGuard permission="admin:panel">
      <AdminConsole />
    </AuthGuard>
  );
}

function AdminConsole() {
  const toast = useUiStore((s) => s.toast);
  const reports = useWorkspaceStore((s) => s.reports);
  const watchlists = useWorkspaceStore((s) => s.watchlists);

  const [users, setUsers] = useState<AdminUser[]>(() => buildUsers());
  const [feedback, setFeedback] = useState<FeedbackEntry[]>(() => buildFeedback());
  const [tab, setTab] = useState('overview');
  const [userQuery, setUserQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<AdminUser | null>(null);
  const [newsOpen, setNewsOpen] = useState(false);
  const [detailFeedback, setDetailFeedback] = useState<FeedbackEntry | null>(null);

  const activity = useMemo(() => buildActivity(users), [users]);
  const newsPool = useMemo(() => getNewsPool().slice(0, 20), []);
  const breadth = useMemo(() => marketBreadth(), []);

  /* ------------------------------ Analytics ------------------------------ */

  const metrics = useMemo(() => {
    const today = lastTradingDay();
    const active = users.filter((u) => u.status === 'active').length;
    const demo = users.filter((u) => u.isDemo).length;
    const thirtyDaysAgo = new Date((today - 30) * MS_DAY).toISOString();
    const newRegistrations = users.filter((u) => u.createdAt >= thirtyDaysAgo).length;
    const sevenDaysAgo = new Date((today - 7) * MS_DAY).toISOString();
    const weeklyActive = users.filter((u) => u.lastSeenAt >= sevenDaysAgo).length;
    const totalReports = users.reduce((s, u) => s + u.reports, 0) + reports.length;
    const totalSessions = users.reduce((s, u) => s + u.sessions, 0);

    // Deterministic 30-day signup trend.
    const trend = Array.from({ length: 30 }, (_, i) => {
      const rng = rngFor('admin-trend', today - (29 - i));
      return Math.round(6 + rng.range(0, 14) + Math.sin(i / 4) * 3);
    });

    return {
      totalUsers: users.length,
      active,
      demo,
      newRegistrations,
      weeklyActive,
      totalReports,
      totalSessions,
      trend,
      byRole: ROLES.map((r) => ({ role: r, count: users.filter((u) => u.role === r).length })),
      byCountry: COUNTRIES.map((c) => ({ country: c, count: users.filter((u) => u.country === c).length })).sort((a, b) => b.count - a.count),
    };
  }, [users, reports]);

  /** Most-viewed assets — deterministic view counts weighted by market cap. */
  const topAssets = useMemo(
    () =>
      ASSETS.filter((a) => a.type === 'stock' || a.type === 'crypto')
        .map((a) => {
          const rng = rngFor('admin-views', a.symbol);
          const views = Math.round(rng.range(120, 1400) * (1 + Math.log10(Math.max(10, a.marketCap)) / 14));
          return { symbol: a.symbol, name: a.name, views, quote: getQuote(a.symbol) };
        })
        .sort((a, b) => b.views - a.views)
        .slice(0, 12),
    [],
  );

  /** Most-watchlisted symbols, seeded from the demo watchlist composition. */
  const popularWatchlist = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of watchlists) for (const item of w.items) counts.set(item.symbol, (counts.get(item.symbol) ?? 0) + 1);
    for (const a of ASSETS.slice(0, 50)) {
      const rng = rngFor('admin-watch', a.symbol);
      counts.set(a.symbol, (counts.get(a.symbol) ?? 0) + rng.int(4, 180));
    }
    return [...counts.entries()]
      .map(([symbol, count]) => ({ symbol, count, name: ASSETS.find((a) => a.symbol === symbol)?.name ?? symbol }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [watchlists]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.toLowerCase();
    return users.filter(
      (u) =>
        (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
        (!roleFilter || u.role === roleFilter) &&
        (!statusFilter || u.status === statusFilter),
    );
  }, [users, userQuery, roleFilter, statusFilter]);

  function updateUser(id: string, patch: Partial<AdminUser>) {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }

  function exportUsers() {
    const csv = toCsv(filteredUsers, [
      { key: 'id', label: 'ID', value: (u) => u.id },
      { key: 'name', label: 'Name', value: (u) => u.name },
      { key: 'email', label: 'Email', value: (u) => u.email },
      { key: 'role', label: 'Role', value: (u) => ROLE_LABELS[u.role] },
      { key: 'status', label: 'Status', value: (u) => u.status },
      { key: 'country', label: 'Country', value: (u) => u.country },
      { key: 'isDemo', label: 'Demo Account', value: (u) => String(u.isDemo) },
      { key: 'createdAt', label: 'Registered', value: (u) => u.createdAt.slice(0, 10) },
      { key: 'lastSeenAt', label: 'Last Seen', value: (u) => u.lastSeenAt.slice(0, 10) },
      { key: 'sessions', label: 'Sessions', value: (u) => u.sessions },
      { key: 'reports', label: 'Reports', value: (u) => u.reports },
    ]);
    downloadCsv(exportFilename('platform-users', 'csv'), csv);
    toast({ title: `${filteredUsers.length} users exported`, variant: 'success' });
  }

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Admin Console"
        description="Platform analytics, user management, content operations and system activity."
        showDemoBadge={false}
        actions={<Badge tone="accent"><ShieldCheck className="h-2.5 w-2.5" aria-hidden /> Administrator access</Badge>}
      >
        <Tabs
          items={[
            { id: 'overview', label: 'Overview', icon: <BarChart3 className="h-3 w-3" /> },
            { id: 'users', label: 'Users', icon: <Users className="h-3 w-3" />, count: users.length },
            { id: 'content', label: 'Content', icon: <Newspaper className="h-3 w-3" /> },
            { id: 'data', label: 'Asset Data', icon: <Database className="h-3 w-3" /> },
            { id: 'feedback', label: 'Feedback', icon: <MessageSquare className="h-3 w-3" />, count: feedback.filter((f) => f.status === 'new').length },
            { id: 'system', label: 'System', icon: <Server className="h-3 w-3" /> },
          ]}
          active={tab}
          onChange={setTab}
          layoutId="admin-tabs"
        />
      </PageHeader>

      <div className="space-y-3 p-3 sm:p-4">
        {/* ------------------------------ Overview ----------------------------- */}
        {tab === 'overview' && (
          <>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <MetricCard icon={<Users className="h-3.5 w-3.5" />} label="Total Users" value={formatNumber(metrics.totalUsers, 0)} sub={`${metrics.active} active`} />
              <MetricCard icon={<Activity className="h-3.5 w-3.5" />} label="Weekly Active" value={formatNumber(metrics.weeklyActive, 0)} sub={`${((metrics.weeklyActive / metrics.totalUsers) * 100).toFixed(0)}% of base`} tone="up" />
              <MetricCard icon={<UserPlus className="h-3.5 w-3.5" />} label="New (30d)" value={formatNumber(metrics.newRegistrations, 0)} sub="registrations" tone="up" />
              <MetricCard icon={<Eye className="h-3.5 w-3.5" />} label="Demo Users" value={formatNumber(metrics.demo, 0)} sub={`${((metrics.demo / metrics.totalUsers) * 100).toFixed(0)}% of base`} />
              <MetricCard icon={<FileText className="h-3.5 w-3.5" />} label="Reports" value={formatNumber(metrics.totalReports, 0)} sub="generated all-time" />
              <MetricCard icon={<TrendingUp className="h-3.5 w-3.5" />} label="Sessions" value={formatCompact(metrics.totalSessions)} sub="cumulative" />
            </div>

            <div className="grid gap-3 lg:grid-cols-3">
              <Panel title="Registrations — Last 30 Days" icon={<UserPlus className="h-3.5 w-3.5" />} className="lg:col-span-2">
                <div className="flex h-40 items-end gap-1">
                  {metrics.trend.map((v, i) => {
                    const max = Math.max(...metrics.trend);
                    return (
                      <div
                        key={i}
                        className="group relative flex-1 rounded-t bg-[var(--accent)] transition-opacity hover:opacity-80"
                        style={{ height: `${(v / max) * 100}%` }}
                        title={`${v} registrations`}
                      >
                        <span className="pointer-events-none absolute -top-5 left-1/2 hidden -translate-x-1/2 rounded bg-[var(--bg-elevated)] px-1 text-[9px] text-[var(--text-primary)] group-hover:block">
                          {v}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex justify-between text-[10px] text-[var(--text-tertiary)]">
                  <span>30 days ago</span>
                  <span className="num">
                    Total {metrics.trend.reduce((s, v) => s + v, 0)} · avg{' '}
                    {(metrics.trend.reduce((s, v) => s + v, 0) / 30).toFixed(1)}/day
                  </span>
                  <span>Today</span>
                </div>
              </Panel>

              <Panel title="Users by Role">
                {metrics.byRole.map((r) => (
                  <div key={r.role} className="mb-2.5">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--text-secondary)]">{ROLE_LABELS[r.role]}</span>
                      <span className="num font-semibold text-[var(--text-primary)]">
                        {r.count} ({((r.count / metrics.totalUsers) * 100).toFixed(0)}%)
                      </span>
                    </div>
                    <div className="mt-0.5 h-1.5 rounded-full bg-[var(--bg-elevated)]">
                      <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-500" style={{ width: `${(r.count / metrics.totalUsers) * 100}%` }} />
                    </div>
                  </div>
                ))}

                <p className="label-xs mb-1.5 mt-4">Top countries</p>
                {metrics.byCountry.slice(0, 5).map((c) => (
                  <div key={c.country} className="flex items-center justify-between py-0.5 text-[11.5px]">
                    <span className="text-[var(--text-secondary)]">
                      {COUNTRY_FLAGS[c.country]} {COUNTRY_NAMES[c.country]}
                    </span>
                    <span className="num text-[var(--text-tertiary)]">{c.count}</span>
                  </div>
                ))}
              </Panel>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <Panel title="Most-Viewed Assets" icon={<Eye className="h-3.5 w-3.5" />} flush>
                <DataTable
                  data={topAssets}
                  rowKey={(a) => a.symbol}
                  dense
                  columns={[
                    {
                      key: 'symbol',
                      header: 'Symbol',
                      accessor: (a) => a.symbol,
                      cell: (a) => (
                        <Link href={`/markets/${a.symbol}`} className="block">
                          <span className="block font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">{a.symbol}</span>
                          <span className="block max-w-[150px] truncate text-[10px] text-[var(--text-tertiary)]">{a.name}</span>
                        </Link>
                      ),
                    },
                    { key: 'views', header: 'Views (30d)', align: 'right', accessor: (a) => a.views, cell: (a) => <span className="num font-semibold">{formatNumber(a.views, 0)}</span> },
                    { key: 'price', header: 'Price', align: 'right', accessor: (a) => a.quote.price, hideBelow: 'sm', cell: (a) => <span className="num">{formatPrice(a.quote.price, a.quote.currency)}</span> },
                    { key: 'change', header: 'Chg %', align: 'right', accessor: (a) => a.quote.changePercent, cell: (a) => <ChangePill value={a.quote.changePercent} size="xs" /> },
                  ]}
                />
              </Panel>

              <Panel title="Most-Watchlisted" icon={<Star className="h-3.5 w-3.5" />} flush>
                <DataTable
                  data={popularWatchlist}
                  rowKey={(a) => a.symbol}
                  dense
                  columns={[
                    {
                      key: 'symbol',
                      header: 'Symbol',
                      accessor: (a) => a.symbol,
                      cell: (a) => (
                        <Link href={`/markets/${a.symbol}`} className="block">
                          <span className="block font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">{a.symbol}</span>
                          <span className="block max-w-[150px] truncate text-[10px] text-[var(--text-tertiary)]">{a.name}</span>
                        </Link>
                      ),
                    },
                    {
                      key: 'count',
                      header: 'Watchlists',
                      align: 'right',
                      accessor: (a) => a.count,
                      cell: (a) => (
                        <span className="flex items-center justify-end gap-1.5">
                          <span className="h-1 w-14 rounded-full bg-[var(--bg-elevated)]">
                            <span
                              className="block h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${(a.count / popularWatchlist[0].count) * 100}%` }}
                            />
                          </span>
                          <span className="num w-9 text-right font-semibold">{a.count}</span>
                        </span>
                      ),
                    },
                  ]}
                />
              </Panel>
            </div>

            <Panel title="Recent System Activity" icon={<Activity className="h-3.5 w-3.5" />} bodyClassName="p-0" scroll className="max-h-[420px]">
              {activity.map((a) => (
                <div key={a.id} className="flex items-start gap-2.5 border-b border-[var(--border-subtle)] p-2.5 last:border-0">
                  <span
                    className={cn(
                      'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                      a.severity === 'critical' ? 'bg-[var(--down)]' : a.severity === 'warning' ? 'bg-amber-400' : a.severity === 'success' ? 'bg-[var(--up)]' : 'bg-sky-400',
                    )}
                  />
                  <p className="min-w-0 flex-1 text-[11.5px] text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">{a.actor}</span> {a.action}{' '}
                    <span className="text-[var(--accent)]">{a.target}</span>
                  </p>
                  <span className="shrink-0 text-[10px] text-[var(--text-tertiary)]">{formatDate(a.at)}</span>
                </div>
              ))}
            </Panel>
          </>
        )}

        {/* -------------------------------- Users ------------------------------ */}
        {tab === 'users' && (
          <Panel
            title="User Management"
            subtitle={`${filteredUsers.length} of ${users.length} users`}
            icon={<Users className="h-3.5 w-3.5" />}
            actions={
              <>
                <Input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search name or email…"
                  sizeVariant="sm"
                  leftIcon={<Search className="h-3 w-3" />}
                  className="w-48"
                  aria-label="Search users"
                />
                <Select
                  sizeVariant="sm"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  options={[{ value: '', label: 'All roles' }, ...ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))]}
                  aria-label="Filter by role"
                  className="w-40"
                />
                <Select
                  sizeVariant="sm"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  options={[
                    { value: '', label: 'All statuses' },
                    { value: 'active', label: 'Active' },
                    { value: 'suspended', label: 'Suspended' },
                    { value: 'pending', label: 'Pending' },
                  ]}
                  aria-label="Filter by status"
                  className="w-36"
                />
                <Button size="xs" variant="secondary" onClick={exportUsers}>Export</Button>
              </>
            }
            flush
          >
            <DataTable
              data={filteredUsers}
              rowKey={(u) => u.id}
              maxHeight="calc(100dvh - 300px)"
              defaultSort={{ key: 'lastSeenAt', dir: 'desc' }}
              columns={[
                {
                  key: 'name',
                  header: 'User',
                  accessor: (u) => u.name,
                  width: '230px',
                  sticky: true,
                  cell: (u) => (
                    <span className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[9px] font-bold text-[var(--accent)]">
                        {initials(u.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-[var(--text-primary)]">{u.name}</span>
                        <span className="block truncate text-[10px] text-[var(--text-tertiary)]">{u.email}</span>
                      </span>
                    </span>
                  ),
                },
                { key: 'role', header: 'Role', accessor: (u) => u.role, cell: (u) => <Badge tone={u.role === 'admin' ? 'accent' : 'outline'}>{ROLE_LABELS[u.role]}</Badge> },
                {
                  key: 'status',
                  header: 'Status',
                  accessor: (u) => u.status,
                  cell: (u) => (
                    <Badge tone={u.status === 'active' ? 'up' : u.status === 'suspended' ? 'down' : 'warning'} dot>
                      {u.status}
                    </Badge>
                  ),
                },
                { key: 'country', header: 'Country', accessor: (u) => u.country, hideBelow: 'lg', cell: (u) => <span>{COUNTRY_FLAGS[u.country]} {u.country}</span> },
                { key: 'type', header: 'Type', accessor: (u) => String(u.isDemo), hideBelow: 'xl', cell: (u) => <span className="text-[var(--text-tertiary)]">{u.isDemo ? 'Demo' : 'Registered'}</span> },
                { key: 'sessions', header: 'Sessions', align: 'right', accessor: (u) => u.sessions, hideBelow: 'md', cell: (u) => <span className="num">{u.sessions}</span> },
                { key: 'reports', header: 'Reports', align: 'right', accessor: (u) => u.reports, hideBelow: 'lg', cell: (u) => <span className="num">{u.reports}</span> },
                { key: 'createdAt', header: 'Registered', accessor: (u) => u.createdAt, hideBelow: 'xl', cell: (u) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(u.createdAt)}</span> },
                { key: 'lastSeenAt', header: 'Last Seen', accessor: (u) => u.lastSeenAt, hideBelow: 'md', cell: (u) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(u.lastSeenAt)}</span> },
                {
                  key: 'actions',
                  header: '',
                  width: '72px',
                  sortable: false,
                  cell: (u) => (
                    <span className="flex justify-end gap-0.5">
                      <Button size="icon-sm" variant="ghost" onClick={() => setEditUser(u)} aria-label={`Edit ${u.name}`} title="Edit user">
                        <Pencil className="h-3 w-3" aria-hidden />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => setSuspendTarget(u)}
                        aria-label={u.status === 'suspended' ? `Reinstate ${u.name}` : `Suspend ${u.name}`}
                        title={u.status === 'suspended' ? 'Reinstate' : 'Suspend'}
                        className={u.status === 'suspended' ? 'text-[var(--up)]' : 'text-[var(--down)]'}
                      >
                        {u.status === 'suspended' ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <Ban className="h-3 w-3" aria-hidden />}
                      </Button>
                    </span>
                  ),
                },
              ]}
            />
          </Panel>
        )}

        {/* ------------------------------- Content ----------------------------- */}
        {tab === 'content' && (
          <Panel
            title="News Management"
            subtitle={`${newsPool.length} articles in the current feed`}
            icon={<Newspaper className="h-3.5 w-3.5" />}
            actions={<Button size="xs" variant="primary" onClick={() => setNewsOpen(true)}>Publish article</Button>}
            flush
          >
            <DataTable
              data={newsPool}
              rowKey={(a) => a.id}
              columns={[
                { key: 'headline', header: 'Headline', accessor: (a) => a.headline, cell: (a) => <Link href={`/news/${a.id}`} className="block max-w-[380px] truncate font-medium text-[var(--text-primary)] hover:text-[var(--accent)]">{a.headline}</Link> },
                { key: 'category', header: 'Category', accessor: (a) => a.category, hideBelow: 'md', cell: (a) => <Badge tone="outline">{a.category}</Badge> },
                { key: 'source', header: 'Source', accessor: (a) => a.source, hideBelow: 'lg', cell: (a) => <span className="text-[var(--text-tertiary)]">{a.source}</span> },
                { key: 'sentiment', header: 'Sentiment', accessor: (a) => a.sentiment, cell: (a) => <Badge tone={a.sentiment === 'positive' ? 'up' : a.sentiment === 'negative' ? 'down' : 'neutral'}>{a.sentiment}</Badge> },
                { key: 'trending', header: 'Trending', accessor: (a) => String(a.trending), hideBelow: 'lg', cell: (a) => (a.trending ? <Badge tone="warning">Yes</Badge> : <span className="text-[var(--text-tertiary)]">—</span>) },
                { key: 'published', header: 'Published', accessor: (a) => a.publishedAt, hideBelow: 'md', cell: (a) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(a.publishedAt)}</span> },
                {
                  key: 'actions',
                  header: '',
                  width: '40px',
                  sortable: false,
                  cell: (a) => (
                    <Link href={`/news/${a.id}`}>
                      <Button size="icon-sm" variant="ghost" aria-label="View article">
                        <Eye className="h-3 w-3" aria-hidden />
                      </Button>
                    </Link>
                  ),
                },
              ]}
            />
          </Panel>
        )}

        {/* ------------------------------ Asset data --------------------------- */}
        {tab === 'data' && (
          <>
            <div className="grid gap-2 sm:grid-cols-4">
              <MetricCard icon={<Database className="h-3.5 w-3.5" />} label="Instruments" value={String(ASSETS.length)} sub="in universe" />
              <MetricCard icon={<TrendingUp className="h-3.5 w-3.5" />} label="Advancing" value={String(breadth.advancers)} tone="up" sub="today" />
              <MetricCard icon={<TrendingUp className="h-3.5 w-3.5" />} label="Declining" value={String(breadth.decliners)} tone="down" sub="today" />
              <MetricCard icon={<BarChart3 className="h-3.5 w-3.5" />} label="Total Volume" value={formatCompact(breadth.totalVolume)} sub="shares traded" />
            </div>

            <Panel title="Instrument Universe" subtitle="Reference data governing every surface in the platform" flush>
              <DataTable
                data={ASSETS}
                rowKey={(a) => a.symbol}
                maxHeight="calc(100dvh - 340px)"
                defaultSort={{ key: 'marketCap', dir: 'desc' }}
                columns={[
                  { key: 'symbol', header: 'Symbol', accessor: (a) => a.symbol, width: '100px', sticky: true, cell: (a) => <Link href={`/markets/${a.symbol}`} className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]">{a.symbol}</Link> },
                  { key: 'name', header: 'Name', accessor: (a) => a.name, cell: (a) => <span className="block max-w-[220px] truncate text-[var(--text-secondary)]">{a.name}</span> },
                  { key: 'type', header: 'Type', accessor: (a) => a.type, cell: (a) => <Badge tone="outline">{a.type}</Badge> },
                  { key: 'exchange', header: 'Exchange', accessor: (a) => a.exchange, hideBelow: 'md', cell: (a) => <span className="text-[var(--text-tertiary)]">{a.exchange}</span> },
                  { key: 'country', header: 'Country', accessor: (a) => a.country, hideBelow: 'lg', cell: (a) => <span>{COUNTRY_FLAGS[a.country]} {a.country}</span> },
                  { key: 'sector', header: 'Sector', accessor: (a) => a.sector, hideBelow: 'xl', cell: (a) => <span className="text-[var(--text-tertiary)]">{a.sector}</span> },
                  { key: 'marketCap', header: 'Market Cap', align: 'right', accessor: (a) => a.marketCap, cell: (a) => <span className="num">{a.marketCap ? formatCompact(a.marketCap, a.currency) : '—'}</span> },
                  { key: 'volatility', header: 'Volatility', align: 'right', accessor: (a) => a.volatility, hideBelow: 'lg', cell: (a) => <span className="num">{(a.volatility * 100).toFixed(0)}%</span> },
                  { key: 'beta', header: 'Beta', align: 'right', accessor: (a) => a.beta, hideBelow: 'xl', cell: (a) => <span className="num">{a.beta.toFixed(2)}</span> },
                  {
                    key: 'spark',
                    header: '30D',
                    align: 'right',
                    sortable: false,
                    width: '80px',
                    hideBelow: 'md',
                    cell: (a) => (
                      <span className="flex justify-end">
                        <Sparkline data={[]} width={0} height={0} />
                        <span className="num text-[10.5px] text-[var(--text-tertiary)]">{formatPrice(getQuote(a.symbol).price, a.currency)}</span>
                      </span>
                    ),
                  },
                ]}
              />
            </Panel>
          </>
        )}

        {/* ------------------------------- Feedback ---------------------------- */}
        {tab === 'feedback' && (
          <Panel title="Feedback Management" subtitle={`${feedback.filter((f) => f.status === 'new').length} new · ${feedback.length} total`} icon={<MessageSquare className="h-3.5 w-3.5" />} flush>
            <DataTable
              data={feedback}
              rowKey={(f) => f.id}
              onRowClick={(f) => setDetailFeedback(f)}
              columns={[
                {
                  key: 'status',
                  header: 'Status',
                  accessor: (f) => f.status,
                  width: '110px',
                  cell: (f) => <Badge tone={f.status === 'new' ? 'accent' : f.status === 'in_progress' ? 'warning' : 'up'}>{f.status.replace('_', ' ')}</Badge>,
                },
                { key: 'subject', header: 'Subject', accessor: (f) => f.subject, cell: (f) => <span className="block max-w-[300px] truncate font-medium text-[var(--text-primary)]">{f.subject}</span> },
                { key: 'category', header: 'Category', accessor: (f) => f.category, hideBelow: 'md', cell: (f) => <Badge tone="outline">{f.category}</Badge> },
                { key: 'name', header: 'From', accessor: (f) => f.name, hideBelow: 'lg', cell: (f) => <span className="block"><span className="block text-[var(--text-secondary)]">{f.name}</span><span className="block text-[10px] text-[var(--text-tertiary)]">{f.email}</span></span> },
                { key: 'createdAt', header: 'Received', accessor: (f) => f.createdAt, hideBelow: 'md', cell: (f) => <span className="text-[10.5px] text-[var(--text-tertiary)]">{formatDate(f.createdAt)}</span> },
                {
                  key: 'actions',
                  header: '',
                  width: '110px',
                  sortable: false,
                  cell: (f) => (
                    <span className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                      <Select
                        sizeVariant="sm"
                        value={f.status}
                        onChange={(e) => {
                          setFeedback((prev) => prev.map((x) => (x.id === f.id ? { ...x, status: e.target.value as FeedbackEntry['status'] } : x)));
                          toast({ title: 'Feedback status updated', variant: 'success' });
                        }}
                        options={[
                          { value: 'new', label: 'New' },
                          { value: 'in_progress', label: 'In progress' },
                          { value: 'resolved', label: 'Resolved' },
                        ]}
                        aria-label="Update status"
                      />
                    </span>
                  ),
                },
              ]}
            />
          </Panel>
        )}

        {/* -------------------------------- System ----------------------------- */}
        {tab === 'system' && (
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel title="System Health" icon={<Server className="h-3.5 w-3.5" />}>
              <div className="space-y-2.5">
                {[
                  ['Market data engine', 'operational', `${ASSETS.length} instruments, deterministic simulation`],
                  ['API routes', 'operational', 'All /api/market endpoints responding'],
                  ['Authentication', 'operational', 'Demo Mode — local credential store'],
                  ['Report generator', 'operational', 'Vector PDF pipeline ready'],
                  ['News engine', 'operational', `${getNewsPool().length} articles in pool`],
                  ['Economic calendar', 'operational', 'Rolling ±45-day window'],
                ].map(([name, status, detail]) => (
                  <div key={name} className="flex items-center justify-between gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-[var(--text-primary)]">{name}</p>
                      <p className="truncate text-[10.5px] text-[var(--text-tertiary)]">{detail}</p>
                    </div>
                    <Badge tone="up" dot>{status}</Badge>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Platform Configuration">
              <dl className="space-y-2 text-[11.5px]">
                <ConfigRow label="Market seed" value={process.env.NEXT_PUBLIC_MARKET_SEED ?? 'finsphere-2026'} />
                <ConfigRow label="Instruments" value={String(ASSETS.length)} />
                <ConfigRow label="Asset classes" value="7 (equity, ETF, index, crypto, FX, commodity, bond)" />
                <ConfigRow label="Daily history" value="1,300 sessions (~5 years)" />
                <ConfigRow label="Session date" value={formatDate(lastTradingDay() * MS_DAY)} />
                <ConfigRow label="News pool" value={`${getNewsPool().length} articles`} />
                <ConfigRow label="Environment" value={process.env.NODE_ENV ?? 'development'} />
              </dl>

              <p className="mt-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5 text-[10.5px] leading-relaxed text-[var(--text-tertiary)]">
                The market engine is fully deterministic: every price, statement and headline derives from the
                seed above. Changing it produces a different but internally consistent synthetic market, which
                is what makes reports reproducible and SSR hydration exact.
              </p>
            </Panel>
          </div>
        )}
      </div>

      {/* ------------------------------- Modals -------------------------------- */}

      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title={`Edit ${editUser?.name}`}
        description={editUser?.email}
        size="sm"
        footer={<Button size="sm" variant="primary" onClick={() => setEditUser(null)}>Done</Button>}
      >
        {editUser && (
          <div className="space-y-3">
            <Select
              label="Role"
              value={editUser.role}
              onChange={(e) => {
                updateUser(editUser.id, { role: e.target.value as UserRole });
                setEditUser({ ...editUser, role: e.target.value as UserRole });
                toast({ title: 'Role updated', variant: 'success' });
              }}
              options={ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
            />
            <Select
              label="Status"
              value={editUser.status}
              onChange={(e) => {
                updateUser(editUser.id, { status: e.target.value as AdminUser['status'] });
                setEditUser({ ...editUser, status: e.target.value as AdminUser['status'] });
                toast({ title: 'Status updated', variant: 'success' });
              }}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'suspended', label: 'Suspended' },
                { value: 'pending', label: 'Pending verification' },
              ]}
            />
            <div className="grid grid-cols-2 gap-2 text-[11.5px]">
              <InfoTile label="Sessions" value={String(editUser.sessions)} />
              <InfoTile label="Reports" value={String(editUser.reports)} />
              <InfoTile label="Portfolios" value={String(editUser.portfolios)} />
              <InfoTile label="Registered" value={formatDate(editUser.createdAt)} />
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        onConfirm={() => {
          if (!suspendTarget) return;
          const next = suspendTarget.status === 'suspended' ? 'active' : 'suspended';
          updateUser(suspendTarget.id, { status: next });
          toast({
            title: next === 'suspended' ? 'User suspended' : 'User reinstated',
            description: suspendTarget.email,
            variant: next === 'suspended' ? 'warning' : 'success',
          });
        }}
        title={suspendTarget?.status === 'suspended' ? 'Reinstate this user?' : 'Suspend this user?'}
        description={
          suspendTarget?.status === 'suspended'
            ? `${suspendTarget?.name} will regain access to the platform immediately.`
            : `${suspendTarget?.name} will be signed out and blocked from signing in until reinstated.`
        }
        confirmLabel={suspendTarget?.status === 'suspended' ? 'Reinstate user' : 'Suspend user'}
        destructive={suspendTarget?.status !== 'suspended'}
      />

      <PublishNewsModal open={newsOpen} onClose={() => setNewsOpen(false)} />

      <Modal
        open={Boolean(detailFeedback)}
        onClose={() => setDetailFeedback(null)}
        title={detailFeedback?.subject}
        description={detailFeedback ? `${detailFeedback.name} · ${detailFeedback.email}` : undefined}
        size="md"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setDetailFeedback(null)}>Close</Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                if (!detailFeedback) return;
                setFeedback((prev) => prev.map((x) => (x.id === detailFeedback.id ? { ...x, status: 'resolved' } : x)));
                setDetailFeedback(null);
                toast({ title: 'Marked as resolved', variant: 'success' });
              }}
            >
              Mark resolved
            </Button>
          </>
        }
      >
        {detailFeedback && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="outline">{detailFeedback.category}</Badge>
              <Badge tone={detailFeedback.status === 'new' ? 'accent' : detailFeedback.status === 'in_progress' ? 'warning' : 'up'}>
                {detailFeedback.status.replace('_', ' ')}
              </Badge>
              <span className="text-[11px] text-[var(--text-tertiary)]">{formatDate(detailFeedback.createdAt)}</span>
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">{detailFeedback.message}</p>
          </div>
        )}
      </Modal>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Fragments                                  */
/* -------------------------------------------------------------------------- */

function MetricCard({
  icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: 'up' | 'down';
}) {
  return (
    <div className="panel px-3 py-2.5">
      <span className="flex items-center gap-1.5 text-[var(--text-tertiary)]">
        {icon}
        <span className="label-xs">{label}</span>
      </span>
      <p className={cn('num mt-1 text-[19px] font-bold leading-none', tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-[var(--text-primary)]')}>
        {value}
      </p>
      {sub && <p className="mt-1 truncate text-[10.5px] text-[var(--text-tertiary)]">{sub}</p>}
    </div>
  );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[var(--text-tertiary)]">{label}</dt>
      <dd className="num truncate font-medium text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] px-2 py-1.5">
      <p className="label-xs">{label}</p>
      <p className="num mt-0.5 font-semibold text-[var(--text-primary)]">{value}</p>
    </div>
  );
}

function PublishNewsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useUiStore((s) => s.toast);
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState('Global Markets');
  const [sentiment, setSentiment] = useState('neutral');
  const [symbols, setSymbols] = useState('');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Publish news article"
      description="Editorial content is injected into the live feed alongside generated coverage."
      size="md"
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!headline.trim() || !summary.trim()}
            onClick={() => {
              toast({
                title: 'Article queued for publication',
                description: 'Editorial injection requires a configured Supabase backend; in Demo Mode the feed is generated.',
                variant: 'info',
              });
              setHeadline('');
              setSummary('');
              setSymbols('');
              onClose();
            }}
          >
            Publish
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input label="Headline" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Enter the story headline" data-autofocus />
        <Textarea label="Summary" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="One or two sentences summarising the story" rows={3} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={['Global Markets', 'Stocks', 'Cryptocurrency', 'Forex', 'Commodities', 'Economy', 'Technology', 'Banking', 'India Markets'].map((c) => ({ value: c, label: c }))}
          />
          <Select
            label="Sentiment"
            value={sentiment}
            onChange={(e) => setSentiment(e.target.value)}
            options={[
              { value: 'positive', label: 'Positive' },
              { value: 'neutral', label: 'Neutral' },
              { value: 'negative', label: 'Negative' },
            ]}
          />
        </div>
        <Input label="Related symbols" value={symbols} onChange={(e) => setSymbols(e.target.value)} placeholder="AAPL, MSFT, NVDA" hint="Comma-separated instrument symbols." />
      </div>
    </Modal>
  );
}
