'use client';

/**
 * Workspace store — the user's persisted terminal state.
 *
 * Owns watchlists, portfolios, alerts, notifications, saved screens, saved
 * articles, reports, dashboard layouts and the paper-trading account. All
 * mutations are synchronous and optimistic; persistence is handled by the
 * zustand `persist` middleware (localStorage in Demo Mode, and the same shape
 * maps directly onto the Supabase tables in `supabase/schema.sql`).
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  Alert,
  AppNotification,
  ClosedTrade,
  DashboardLayout,
  NotificationKind,
  OrderKind,
  OrderSide,
  PaperAccount,
  PaperOrder,
  Portfolio,
  SavedReport,
  SavedScreen,
  Transaction,
  Watchlist,
  WatchlistItem,
  WidgetId,
  WidgetInstance,
} from '@/types/app';
import {
  DEFAULT_WIDGETS,
  DEMO_USER_ID,
  demoAlerts,
  demoDashboardLayout,
  demoNotifications,
  demoPaperAccount,
  demoPortfolio,
  demoSavedScreens,
  demoWatchlists,
  PAPER_STARTING_BALANCE,
  uid,
} from '@/lib/demo/seed';
import { getQuote } from '@/lib/market/quotes';
import { getAsset } from '@/lib/market/universe';
import { priceInBase } from '@/lib/market/fx';

export interface WorkspaceState {
  seeded: boolean;
  watchlists: Watchlist[];
  portfolios: Portfolio[];
  activePortfolioId: string | null;
  alerts: Alert[];
  notifications: AppNotification[];
  savedScreens: SavedScreen[];
  savedArticleIds: string[];
  reports: SavedReport[];
  layouts: DashboardLayout[];
  activeLayoutId: string | null;
  paperAccount: PaperAccount | null;
  compareSymbols: string[];
  recentSymbols: string[];

  seedDemoData: (userId?: string) => void;
  resetWorkspace: () => void;

  /* Watchlists */
  createWatchlist: (name: string, description?: string, color?: string) => string;
  renameWatchlist: (id: string, name: string) => void;
  deleteWatchlist: (id: string) => void;
  addToWatchlist: (watchlistId: string, symbol: string) => void;
  removeFromWatchlist: (watchlistId: string, symbol: string) => void;
  reorderWatchlist: (watchlistId: string, from: number, to: number) => void;
  updateWatchlistItem: (watchlistId: string, symbol: string, patch: Partial<WatchlistItem>) => void;
  isWatched: (symbol: string) => boolean;
  toggleWatch: (symbol: string) => void;

  /* Portfolios */
  createPortfolio: (name: string, baseCurrency?: string, cash?: number) => string;
  deletePortfolio: (id: string) => void;
  setActivePortfolio: (id: string) => void;
  updatePortfolio: (id: string, patch: Partial<Portfolio>) => void;
  addTransaction: (portfolioId: string, tx: Omit<Transaction, 'id' | 'portfolioId' | 'createdAt'>) => void;
  updateTransaction: (portfolioId: string, txId: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (portfolioId: string, txId: string) => void;

  /* Alerts */
  createAlert: (alert: Omit<Alert, 'id' | 'userId' | 'createdAt' | 'status' | 'triggeredAt' | 'lastValue'>) => void;
  updateAlert: (id: string, patch: Partial<Alert>) => void;
  deleteAlert: (id: string) => void;
  evaluateAlerts: () => void;

  /* Notifications */
  pushNotification: (n: {
    kind: NotificationKind;
    title: string;
    body: string;
    symbol?: string | null;
    href?: string | null;
    severity?: AppNotification['severity'];
  }) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearNotifications: () => void;

  /* Screens + articles + reports */
  saveScreen: (name: string, filters: Record<string, unknown>) => void;
  deleteScreen: (id: string) => void;
  toggleSaveArticle: (articleId: string) => void;
  saveReport: (report: Omit<SavedReport, 'id' | 'userId' | 'createdAt'>) => SavedReport;
  deleteReport: (id: string) => void;

  /* Dashboard layouts */
  addWidget: (widget: WidgetId) => void;
  removeWidget: (instanceId: string) => void;
  moveWidget: (instanceId: string, direction: -1 | 1) => void;
  reorderWidgets: (fromId: string, toId: string) => void;
  resizeWidget: (instanceId: string, w: number, h: number) => void;
  saveLayout: (name: string) => void;
  loadLayout: (id: string) => void;
  deleteLayout: (id: string) => void;
  resetLayout: () => void;

  /* Paper trading */
  placeOrder: (input: {
    symbol: string;
    side: OrderSide;
    kind: OrderKind;
    quantity: number;
    limitPrice?: number | null;
    stopPrice?: number | null;
  }) => { ok: boolean; error?: string; order?: PaperOrder };
  cancelOrder: (orderId: string) => void;
  processOpenOrders: () => void;
  resetPaperAccount: () => void;

  /* Compare + recents */
  toggleCompare: (symbol: string) => void;
  setCompare: (symbols: string[]) => void;
  trackRecent: (symbol: string) => void;
}

const PAPER_FEE_RATE = 0.0005;

/**
 * The paper-trading account holds a single USD cash balance, so a price quoted
 * in another currency must be converted before it can be debited. Real brokers
 * either do this or reject the order outright; silently mixing currencies would
 * corrupt the balance.
 */
const PAPER_BASE_CURRENCY = 'USD';

function paperPrice(symbol: string): number {
  return priceInBase(symbol, getQuote(symbol).price, PAPER_BASE_CURRENCY);
}

function nowIso(): string {
  return new Date().toISOString();
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      seeded: false,
      watchlists: [],
      portfolios: [],
      activePortfolioId: null,
      alerts: [],
      notifications: [],
      savedScreens: [],
      savedArticleIds: [],
      reports: [],
      layouts: [],
      activeLayoutId: null,
      paperAccount: null,
      compareSymbols: ['AAPL', 'MSFT', 'NVDA'],
      recentSymbols: [],

      seedDemoData(userId = DEMO_USER_ID) {
        if (get().seeded) return;
        const portfolio = demoPortfolio(userId);
        const layout = demoDashboardLayout(userId);
        set({
          seeded: true,
          watchlists: demoWatchlists(userId),
          portfolios: [portfolio],
          activePortfolioId: portfolio.id,
          alerts: demoAlerts(userId),
          notifications: demoNotifications(userId),
          savedScreens: demoSavedScreens(userId),
          savedArticleIds: [],
          reports: [],
          layouts: [layout],
          activeLayoutId: layout.id,
          paperAccount: demoPaperAccount(userId),
        });
      },

      resetWorkspace() {
        set({
          seeded: false,
          watchlists: [],
          portfolios: [],
          activePortfolioId: null,
          alerts: [],
          notifications: [],
          savedScreens: [],
          savedArticleIds: [],
          reports: [],
          layouts: [],
          activeLayoutId: null,
          paperAccount: null,
          compareSymbols: ['AAPL', 'MSFT', 'NVDA'],
          recentSymbols: [],
        });
        get().seedDemoData();
      },

      /* ---------------------------- Watchlists ---------------------------- */

      createWatchlist(name, description, color = '#f5a623') {
        const id = uid('wl');
        set((s) => ({
          watchlists: [
            ...s.watchlists,
            {
              id,
              userId: DEMO_USER_ID,
              name,
              description: description ?? null,
              color,
              isDefault: s.watchlists.length === 0,
              createdAt: nowIso(),
              items: [],
            },
          ],
        }));
        return id;
      },

      renameWatchlist(id, name) {
        set((s) => ({
          watchlists: s.watchlists.map((w) => (w.id === id ? { ...w, name } : w)),
        }));
      },

      deleteWatchlist(id) {
        set((s) => ({ watchlists: s.watchlists.filter((w) => w.id !== id) }));
      },

      addToWatchlist(watchlistId, symbol) {
        const upper = symbol.toUpperCase();
        if (!getAsset(upper)) return;
        set((s) => ({
          watchlists: s.watchlists.map((w) => {
            if (w.id !== watchlistId) return w;
            if (w.items.some((i) => i.symbol === upper)) return w;
            return {
              ...w,
              items: [
                ...w.items,
                {
                  id: uid('wli'),
                  watchlistId,
                  symbol: upper,
                  position: w.items.length,
                  note: null,
                  targetPrice: null,
                  addedAt: nowIso(),
                  addedPrice: getQuote(upper).price,
                },
              ],
            };
          }),
        }));
      },

      removeFromWatchlist(watchlistId, symbol) {
        set((s) => ({
          watchlists: s.watchlists.map((w) =>
            w.id === watchlistId
              ? {
                  ...w,
                  items: w.items
                    .filter((i) => i.symbol !== symbol.toUpperCase())
                    .map((i, idx) => ({ ...i, position: idx })),
                }
              : w,
          ),
        }));
      },

      reorderWatchlist(watchlistId, from, to) {
        set((s) => ({
          watchlists: s.watchlists.map((w) => {
            if (w.id !== watchlistId) return w;
            const items = [...w.items].sort((a, b) => a.position - b.position);
            if (from < 0 || to < 0 || from >= items.length || to >= items.length) return w;
            const [moved] = items.splice(from, 1);
            items.splice(to, 0, moved);
            return { ...w, items: items.map((i, idx) => ({ ...i, position: idx })) };
          }),
        }));
      },

      updateWatchlistItem(watchlistId, symbol, patch) {
        set((s) => ({
          watchlists: s.watchlists.map((w) =>
            w.id === watchlistId
              ? {
                  ...w,
                  items: w.items.map((i) =>
                    i.symbol === symbol.toUpperCase() ? { ...i, ...patch } : i,
                  ),
                }
              : w,
          ),
        }));
      },

      isWatched(symbol) {
        const upper = symbol.toUpperCase();
        return get().watchlists.some((w) => w.items.some((i) => i.symbol === upper));
      },

      toggleWatch(symbol) {
        const upper = symbol.toUpperCase();
        const state = get();
        const containing = state.watchlists.find((w) => w.items.some((i) => i.symbol === upper));
        if (containing) {
          state.removeFromWatchlist(containing.id, upper);
          state.pushNotification({
            kind: 'system',
            title: `${upper} removed`,
            body: `Removed from ${containing.name}.`,
            symbol: upper,
            severity: 'info',
          });
          return;
        }
        const target = state.watchlists.find((w) => w.isDefault) ?? state.watchlists[0];
        if (!target) {
          const id = state.createWatchlist('My Watchlist');
          get().addToWatchlist(id, upper);
        } else {
          state.addToWatchlist(target.id, upper);
        }
        get().pushNotification({
          kind: 'system',
          title: `${upper} added to watchlist`,
          body: `Now tracking ${getAsset(upper)?.name ?? upper}.`,
          symbol: upper,
          href: `/markets/${upper}`,
          severity: 'success',
        });
      },

      /* ---------------------------- Portfolios ---------------------------- */

      createPortfolio(name, baseCurrency = 'USD', cash = 100000) {
        const id = uid('pf');
        set((s) => ({
          portfolios: [
            ...s.portfolios,
            {
              id,
              userId: DEMO_USER_ID,
              name,
              description: null,
              baseCurrency,
              cash,
              benchmarkSymbol: 'SPX',
              createdAt: nowIso(),
              holdings: [],
              transactions: [
                {
                  id: uid('tx'),
                  portfolioId: id,
                  symbol: 'CASH',
                  type: 'deposit',
                  quantity: 1,
                  price: cash,
                  fees: 0,
                  date: new Date().toISOString().slice(0, 10),
                  notes: 'Opening balance',
                  createdAt: nowIso(),
                },
              ],
            },
          ],
          activePortfolioId: id,
        }));
        return id;
      },

      deletePortfolio(id) {
        set((s) => {
          const portfolios = s.portfolios.filter((p) => p.id !== id);
          return {
            portfolios,
            activePortfolioId:
              s.activePortfolioId === id ? (portfolios[0]?.id ?? null) : s.activePortfolioId,
          };
        });
      },

      setActivePortfolio(id) {
        set({ activePortfolioId: id });
      },

      updatePortfolio(id, patch) {
        set((s) => ({
          portfolios: s.portfolios.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }));
      },

      addTransaction(portfolioId, tx) {
        const full: Transaction = {
          ...tx,
          id: uid('tx'),
          portfolioId,
          createdAt: nowIso(),
        };
        set((s) => ({
          portfolios: s.portfolios.map((p) => {
            if (p.id !== portfolioId) return p;
            let cash = p.cash;
            if (tx.type === 'buy') cash -= tx.price * tx.quantity + (tx.fees ?? 0);
            if (tx.type === 'sell') cash += tx.price * tx.quantity - (tx.fees ?? 0);
            if (tx.type === 'dividend') cash += tx.price * (tx.quantity || 1);
            if (tx.type === 'deposit') cash += tx.price * (tx.quantity || 1);
            if (tx.type === 'withdrawal') cash -= tx.price * (tx.quantity || 1);
            return {
              ...p,
              cash: Number(cash.toFixed(2)),
              transactions: [full, ...p.transactions],
            };
          }),
        }));
        get().pushNotification({
          kind: 'portfolio',
          title: `${tx.type.toUpperCase()} recorded`,
          body: `${tx.quantity} ${tx.symbol} at ${tx.price}.`,
          symbol: tx.symbol,
          href: '/portfolio',
          severity: 'success',
        });
      },

      updateTransaction(portfolioId, txId, patch) {
        set((s) => ({
          portfolios: s.portfolios.map((p) =>
            p.id === portfolioId
              ? {
                  ...p,
                  transactions: p.transactions.map((t) => (t.id === txId ? { ...t, ...patch } : t)),
                }
              : p,
          ),
        }));
      },

      deleteTransaction(portfolioId, txId) {
        set((s) => ({
          portfolios: s.portfolios.map((p) => {
            if (p.id !== portfolioId) return p;
            const tx = p.transactions.find((t) => t.id === txId);
            let cash = p.cash;
            if (tx) {
              // Reverse the cash effect of the deleted transaction.
              if (tx.type === 'buy') cash += tx.price * tx.quantity + (tx.fees ?? 0);
              if (tx.type === 'sell') cash -= tx.price * tx.quantity - (tx.fees ?? 0);
              if (tx.type === 'dividend') cash -= tx.price * (tx.quantity || 1);
              if (tx.type === 'deposit') cash -= tx.price * (tx.quantity || 1);
              if (tx.type === 'withdrawal') cash += tx.price * (tx.quantity || 1);
            }
            return {
              ...p,
              cash: Number(cash.toFixed(2)),
              transactions: p.transactions.filter((t) => t.id !== txId),
            };
          }),
        }));
      },

      /* ------------------------------ Alerts ------------------------------ */

      createAlert(alert) {
        const full: Alert = {
          ...alert,
          id: uid('al'),
          userId: DEMO_USER_ID,
          status: 'active',
          createdAt: nowIso(),
          triggeredAt: null,
          lastValue: alert.symbol ? getQuote(alert.symbol).price : null,
        };
        set((s) => ({ alerts: [full, ...s.alerts] }));
        get().pushNotification({
          kind: 'system',
          title: 'Alert created',
          body: `Monitoring ${alert.symbol ?? 'portfolio'} for ${alert.type.replace(/_/g, ' ')}.`,
          symbol: alert.symbol,
          href: '/alerts',
          severity: 'success',
        });
      },

      updateAlert(id, patch) {
        set((s) => ({ alerts: s.alerts.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
      },

      deleteAlert(id) {
        set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) }));
      },

      /**
       * Evaluate active alerts against the current tape. Called by the tick
       * loop; triggering an alert also raises a notification.
       */
      evaluateAlerts() {
        const state = get();
        const triggered: Alert[] = [];

        const next = state.alerts.map((alert) => {
          if (alert.status !== 'active' || !alert.symbol) return alert;
          const asset = getAsset(alert.symbol);
          if (!asset) return alert;
          const quote = getQuote(alert.symbol);

          let fire = false;
          switch (alert.type) {
            case 'price_above':
              fire = quote.price >= alert.threshold;
              break;
            case 'price_below':
              fire = quote.price <= alert.threshold;
              break;
            case 'percent_move':
              fire = Math.abs(quote.changePercent) >= alert.threshold;
              break;
            case 'volume_above':
              fire = quote.volume >= alert.threshold;
              break;
            default:
              fire = false;
          }

          if (!fire) return { ...alert, lastValue: quote.price };
          const updated: Alert = {
            ...alert,
            status: alert.repeat ? 'active' : 'triggered',
            triggeredAt: nowIso(),
            lastValue: quote.price,
          };
          triggered.push(updated);
          return updated;
        });

        if (!triggered.length) return;
        set({ alerts: next });
        for (const a of triggered) {
          get().pushNotification({
            kind: 'alert',
            title: `${a.symbol} alert triggered`,
            body: `${a.type.replace(/_/g, ' ')} condition met at ${a.lastValue?.toFixed(2)}.`,
            symbol: a.symbol,
            href: `/markets/${a.symbol}`,
            severity: 'warning',
          });
        }
      },

      /* -------------------------- Notifications --------------------------- */

      pushNotification(n) {
        const full: AppNotification = {
          id: uid('nt'),
          userId: DEMO_USER_ID,
          kind: n.kind,
          title: n.title,
          body: n.body,
          symbol: n.symbol ?? null,
          href: n.href ?? null,
          read: false,
          createdAt: nowIso(),
          severity: n.severity ?? 'info',
        };
        set((s) => ({ notifications: [full, ...s.notifications].slice(0, 120) }));
      },

      markNotificationRead(id) {
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        }));
      },

      markAllNotificationsRead() {
        set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
      },

      deleteNotification(id) {
        set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }));
      },

      clearNotifications() {
        set({ notifications: [] });
      },

      /* ----------------------- Screens / articles -------------------------- */

      saveScreen(name, filters) {
        set((s) => ({
          savedScreens: [
            { id: uid('sc'), userId: DEMO_USER_ID, name, filters, createdAt: nowIso() },
            ...s.savedScreens,
          ],
        }));
      },

      deleteScreen(id) {
        set((s) => ({ savedScreens: s.savedScreens.filter((x) => x.id !== id) }));
      },

      toggleSaveArticle(articleId) {
        set((s) => ({
          savedArticleIds: s.savedArticleIds.includes(articleId)
            ? s.savedArticleIds.filter((x) => x !== articleId)
            : [articleId, ...s.savedArticleIds],
        }));
      },

      saveReport(report) {
        const full: SavedReport = {
          ...report,
          id: uid('rp'),
          userId: DEMO_USER_ID,
          createdAt: nowIso(),
        };
        set((s) => ({ reports: [full, ...s.reports] }));
        get().pushNotification({
          kind: 'report',
          title: 'Report saved',
          body: `${report.title} is available in your report library.`,
          href: '/reports',
          severity: 'success',
        });
        return full;
      },

      deleteReport(id) {
        set((s) => ({ reports: s.reports.filter((r) => r.id !== id) }));
      },

      /* --------------------------- Dashboard ------------------------------ */

      addWidget(widget) {
        set((s) => {
          const layouts = s.layouts.length ? s.layouts : [demoDashboardLayout()];
          const activeId = s.activeLayoutId ?? layouts[0].id;
          return {
            layouts: layouts.map((l) =>
              l.id === activeId
                ? {
                    ...l,
                    widgets: [
                      ...l.widgets,
                      {
                        id: uid('w'),
                        widget,
                        w: 4,
                        h: 7,
                        order: l.widgets.length,
                      } satisfies WidgetInstance,
                    ],
                    updatedAt: nowIso(),
                  }
                : l,
            ),
            activeLayoutId: activeId,
          };
        });
      },

      removeWidget(instanceId) {
        set((s) => ({
          layouts: s.layouts.map((l) =>
            l.id === s.activeLayoutId
              ? {
                  ...l,
                  widgets: l.widgets
                    .filter((w) => w.id !== instanceId)
                    .map((w, i) => ({ ...w, order: i })),
                  updatedAt: nowIso(),
                }
              : l,
          ),
        }));
      },

      moveWidget(instanceId, direction) {
        set((s) => ({
          layouts: s.layouts.map((l) => {
            if (l.id !== s.activeLayoutId) return l;
            const widgets = [...l.widgets].sort((a, b) => a.order - b.order);
            const idx = widgets.findIndex((w) => w.id === instanceId);
            const target = idx + direction;
            if (idx === -1 || target < 0 || target >= widgets.length) return l;
            [widgets[idx], widgets[target]] = [widgets[target], widgets[idx]];
            return {
              ...l,
              widgets: widgets.map((w, i) => ({ ...w, order: i })),
              updatedAt: nowIso(),
            };
          }),
        }));
      },

      reorderWidgets(fromId, toId) {
        set((s) => ({
          layouts: s.layouts.map((l) => {
            if (l.id !== s.activeLayoutId) return l;
            const widgets = [...l.widgets].sort((a, b) => a.order - b.order);
            const from = widgets.findIndex((w) => w.id === fromId);
            const to = widgets.findIndex((w) => w.id === toId);
            if (from === -1 || to === -1 || from === to) return l;
            const [moved] = widgets.splice(from, 1);
            widgets.splice(to, 0, moved);
            return {
              ...l,
              widgets: widgets.map((w, i) => ({ ...w, order: i })),
              updatedAt: nowIso(),
            };
          }),
        }));
      },

      resizeWidget(instanceId, w, h) {
        set((s) => ({
          layouts: s.layouts.map((l) =>
            l.id === s.activeLayoutId
              ? {
                  ...l,
                  widgets: l.widgets.map((x) =>
                    x.id === instanceId
                      ? { ...x, w: Math.max(3, Math.min(12, w)), h: Math.max(4, Math.min(16, h)) }
                      : x,
                  ),
                  updatedAt: nowIso(),
                }
              : l,
          ),
        }));
      },

      saveLayout(name) {
        set((s) => {
          const active = s.layouts.find((l) => l.id === s.activeLayoutId);
          const id = uid('dl');
          return {
            layouts: [
              ...s.layouts,
              {
                id,
                userId: DEMO_USER_ID,
                name,
                widgets: active ? active.widgets.map((w) => ({ ...w })) : DEFAULT_WIDGETS,
                isDefault: false,
                updatedAt: nowIso(),
              },
            ],
            activeLayoutId: id,
          };
        });
      },

      loadLayout(id) {
        set({ activeLayoutId: id });
      },

      deleteLayout(id) {
        set((s) => {
          const layouts = s.layouts.filter((l) => l.id !== id);
          return {
            layouts,
            activeLayoutId: s.activeLayoutId === id ? (layouts[0]?.id ?? null) : s.activeLayoutId,
          };
        });
      },

      resetLayout() {
        set((s) => ({
          layouts: s.layouts.map((l) =>
            l.id === s.activeLayoutId
              ? { ...l, widgets: DEFAULT_WIDGETS.map((w) => ({ ...w })), updatedAt: nowIso() }
              : l,
          ),
        }));
      },

      /* ------------------------- Paper trading ---------------------------- */

      placeOrder({ symbol, side, kind, quantity, limitPrice = null, stopPrice = null }) {
        const upper = symbol.toUpperCase();
        const asset = getAsset(upper);
        if (!asset) return { ok: false, error: 'Unknown instrument.' };
        if (!Number.isFinite(quantity) || quantity <= 0) {
          return { ok: false, error: 'Quantity must be greater than zero.' };
        }

        const account = get().paperAccount ?? demoPaperAccount();
        const marketFill = paperPrice(upper);

        // Validate before mutating.
        if (side === 'sell') {
          const pos = account.positions.find((p) => p.symbol === upper);
          if (!pos || pos.quantity < quantity) {
            return { ok: false, error: `Insufficient position. You hold ${pos?.quantity ?? 0} ${upper}.` };
          }
        }
        if (side === 'buy' && kind === 'market') {
          const cost = marketFill * quantity * (1 + PAPER_FEE_RATE);
          if (cost > account.cash) {
            return {
              ok: false,
              error: `Insufficient buying power. Required ${cost.toFixed(2)}, available ${account.cash.toFixed(2)}.`,
            };
          }
        }

        const order: PaperOrder = {
          id: uid('po'),
          userId: DEMO_USER_ID,
          accountId: account.id,
          symbol: upper,
          side,
          kind,
          quantity,
          limitPrice,
          stopPrice,
          filledPrice: null,
          filledQuantity: 0,
          status: 'open',
          fees: 0,
          createdAt: nowIso(),
          updatedAt: nowIso(),
          rejectReason: null,
        };

        let nextAccount: PaperAccount = { ...account, orders: [order, ...account.orders] };
        if (kind === 'market') {
          nextAccount = fillOrder(nextAccount, order, marketFill);
        }

        set({ paperAccount: nextAccount });
        get().pushNotification({
          kind: 'system',
          title: kind === 'market' ? 'Order filled' : 'Order placed',
          body: `${side.toUpperCase()} ${quantity} ${upper}${kind === 'market' ? ` at ${marketFill.toFixed(2)} ${PAPER_BASE_CURRENCY}` : ` — ${kind} @ ${limitPrice ?? stopPrice}`}.`,
          symbol: upper,
          href: '/trading',
          severity: kind === 'market' ? 'success' : 'info',
        });

        return { ok: true, order };
      },

      cancelOrder(orderId) {
        set((s) => {
          if (!s.paperAccount) return s;
          return {
            paperAccount: {
              ...s.paperAccount,
              orders: s.paperAccount.orders.map((o) =>
                o.id === orderId && o.status === 'open'
                  ? { ...o, status: 'cancelled', updatedAt: nowIso() }
                  : o,
              ),
            },
          };
        });
      },

      /** Match resting limit/stop orders against the current tape. */
      processOpenOrders() {
        const account = get().paperAccount;
        if (!account) return;
        const open = account.orders.filter((o) => o.status === 'open');
        if (!open.length) return;

        let next = account;
        const filled: PaperOrder[] = [];

        for (const order of open) {
          const px = paperPrice(order.symbol);
          let shouldFill = false;
          if (order.kind === 'limit') {
            shouldFill =
              order.side === 'buy'
                ? order.limitPrice != null && px <= order.limitPrice
                : order.limitPrice != null && px >= order.limitPrice;
          } else if (order.kind === 'stop') {
            shouldFill =
              order.side === 'buy'
                ? order.stopPrice != null && px >= order.stopPrice
                : order.stopPrice != null && px <= order.stopPrice;
          }
          if (!shouldFill) continue;
          const fillPrice = order.kind === 'limit' ? (order.limitPrice as number) : px;
          const before = next;
          next = fillOrder(next, order, fillPrice);
          if (next !== before) filled.push(order);
        }

        if (!filled.length) return;
        set({ paperAccount: next });
        for (const o of filled) {
          get().pushNotification({
            kind: 'system',
            title: 'Resting order filled',
            body: `${o.side.toUpperCase()} ${o.quantity} ${o.symbol} executed.`,
            symbol: o.symbol,
            href: '/trading',
            severity: 'success',
          });
        }
      },

      resetPaperAccount() {
        set({
          paperAccount: {
            id: uid('pa'),
            userId: DEMO_USER_ID,
            startingBalance: PAPER_STARTING_BALANCE,
            cash: PAPER_STARTING_BALANCE,
            positions: [],
            orders: [],
            closedTrades: [],
            createdAt: nowIso(),
          },
        });
      },

      /* --------------------------- Compare -------------------------------- */

      toggleCompare(symbol) {
        const upper = symbol.toUpperCase();
        set((s) => {
          if (s.compareSymbols.includes(upper)) {
            return { compareSymbols: s.compareSymbols.filter((x) => x !== upper) };
          }
          if (s.compareSymbols.length >= 4) {
            return { compareSymbols: [...s.compareSymbols.slice(1), upper] };
          }
          return { compareSymbols: [...s.compareSymbols, upper] };
        });
      },

      setCompare(symbols) {
        set({ compareSymbols: symbols.slice(0, 4).map((s) => s.toUpperCase()) });
      },

      trackRecent(symbol) {
        const upper = symbol.toUpperCase();
        set((s) => ({
          recentSymbols: [upper, ...s.recentSymbols.filter((x) => x !== upper)].slice(0, 12),
        }));
      },
    }),
    {
      name: 'finsphere.workspace',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

/* -------------------------------------------------------------------------- */
/*                            Paper-fill mechanics                             */
/* -------------------------------------------------------------------------- */

/**
 * Apply a fill to the account: adjust cash, position and — for sells — book a
 * closed trade with realized P&L. Returns the original account unchanged if the
 * fill is not affordable, so callers can treat it as a no-op.
 */
function fillOrder(account: PaperAccount, order: PaperOrder, price: number): PaperAccount {
  const fees = Number((price * order.quantity * PAPER_FEE_RATE).toFixed(2));
  const positions = [...account.positions];
  const idx = positions.findIndex((p) => p.symbol === order.symbol);
  let cash = account.cash;
  const closedTrades: ClosedTrade[] = [...account.closedTrades];

  if (order.side === 'buy') {
    const cost = price * order.quantity + fees;
    if (cost > cash) {
      return {
        ...account,
        orders: account.orders.map((o) =>
          o.id === order.id
            ? { ...o, status: 'rejected', rejectReason: 'Insufficient buying power', updatedAt: nowIso() }
            : o,
        ),
      };
    }
    cash -= cost;
    if (idx === -1) {
      positions.push({
        symbol: order.symbol,
        quantity: order.quantity,
        avgPrice: price,
        openedAt: nowIso(),
      });
    } else {
      const p = positions[idx];
      const q = p.quantity + order.quantity;
      positions[idx] = {
        ...p,
        avgPrice: Number(((p.avgPrice * p.quantity + price * order.quantity) / q).toFixed(4)),
        quantity: q,
      };
    }
  } else {
    if (idx === -1 || positions[idx].quantity < order.quantity) {
      return {
        ...account,
        orders: account.orders.map((o) =>
          o.id === order.id
            ? { ...o, status: 'rejected', rejectReason: 'Insufficient position', updatedAt: nowIso() }
            : o,
        ),
      };
    }
    const p = positions[idx];
    cash += price * order.quantity - fees;
    const realizedPL = Number(((price - p.avgPrice) * order.quantity - fees).toFixed(2));
    closedTrades.unshift({
      id: uid('ct'),
      symbol: order.symbol,
      quantity: order.quantity,
      entryPrice: p.avgPrice,
      exitPrice: price,
      realizedPL,
      realizedPLPercent: Number(((realizedPL / (p.avgPrice * order.quantity)) * 100).toFixed(2)),
      openedAt: p.openedAt,
      closedAt: nowIso(),
      fees,
    });
    const remaining = p.quantity - order.quantity;
    if (remaining <= 1e-9) positions.splice(idx, 1);
    else positions[idx] = { ...p, quantity: Number(remaining.toFixed(6)) };
  }

  return {
    ...account,
    cash: Number(cash.toFixed(2)),
    positions,
    closedTrades,
    orders: account.orders.map((o) =>
      o.id === order.id
        ? {
            ...o,
            status: 'filled',
            filledPrice: price,
            filledQuantity: order.quantity,
            fees,
            updatedAt: nowIso(),
          }
        : o,
    ),
  };
}
