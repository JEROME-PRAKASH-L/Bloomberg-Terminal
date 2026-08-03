'use client';

/**
 * Authentication and authorisation store.
 *
 * Two backends, one interface:
 *  • Supabase — used automatically when credentials are configured.
 *  • Demo Mode — a local credential store persisted to localStorage, so the
 *    full product (including registration and role switching) works offline.
 *
 * Role-based access control is enforced in one place: `ROLE_PERMISSIONS`.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Permission, UserProfile, UserRole } from '@/types/app';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { demoProfile, DEMO_USER_ID, uid } from '@/lib/demo/seed';

/* -------------------------------------------------------------------------- */
/*                                    RBAC                                     */
/* -------------------------------------------------------------------------- */

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  investor: [
    'portfolio:read',
    'portfolio:write',
    'watchlist:write',
    'reports:generate',
    'trading:paper',
    'ai:assistant',
    'alerts:write',
  ],
  analyst: [
    'portfolio:read',
    'watchlist:write',
    'reports:generate',
    'reports:advanced',
    'screener:advanced',
    'trading:paper',
    'ai:assistant',
    'alerts:write',
  ],
  portfolio_manager: [
    'portfolio:read',
    'portfolio:write',
    'watchlist:write',
    'reports:generate',
    'reports:advanced',
    'screener:advanced',
    'trading:paper',
    'ai:assistant',
    'alerts:write',
  ],
  admin: [
    'portfolio:read',
    'portfolio:write',
    'watchlist:write',
    'reports:generate',
    'reports:advanced',
    'screener:advanced',
    'trading:paper',
    'ai:assistant',
    'alerts:write',
    'admin:panel',
    'admin:users',
    'admin:content',
  ],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  investor: 'Individual Investor',
  analyst: 'Financial Analyst',
  portfolio_manager: 'Portfolio Manager',
  admin: 'Administrator',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  investor: 'Track holdings, build watchlists and generate personal reports.',
  analyst: 'Advanced screening, comparison tooling and research-grade reporting.',
  portfolio_manager: 'Full portfolio construction, risk analytics and attribution.',
  admin: 'Platform administration, user management and content operations.',
};

export function hasPermission(role: UserRole | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/* -------------------------------------------------------------------------- */
/*                             Demo credential store                           */
/* -------------------------------------------------------------------------- */

interface DemoCredential {
  email: string;
  /** Demo Mode only. Never a real password store — see README security notes. */
  passwordHash: string;
  profile: UserProfile;
}

/** Non-cryptographic digest. Adequate for a local-only demo credential check. */
function digest(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/* -------------------------------------------------------------------------- */
/*                                   Store                                     */
/* -------------------------------------------------------------------------- */

export interface AuthState {
  user: UserProfile | null;
  status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated';
  error: string | null;
  demoCredentials: DemoCredential[];
  /** True when running without Supabase credentials. */
  demoMode: boolean;

  initialise: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (input: {
    email: string;
    password: string;
    fullName: string;
    role: UserRole;
  }) => Promise<{ ok: boolean; error?: string }>;
  signInWithDemo: () => Promise<void>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  updatePassword: (current: string, next: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => void;
  deleteAccount: () => Promise<void>;
  can: (permission: Permission) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      status: 'idle',
      error: null,
      demoCredentials: [],
      demoMode: !isSupabaseConfigured(),

      async initialise() {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          set({ demoMode: true, status: get().user ? 'authenticated' : 'unauthenticated' });
          return;
        }
        set({ status: 'loading', demoMode: false });
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          const u = data.session.user;
          const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
          set({
            user: demoProfile({
              id: u.id,
              email: u.email ?? '',
              fullName: (meta.full_name as string) ?? u.email?.split('@')[0] ?? 'Trader',
              role: (meta.role as UserRole) ?? 'investor',
              isDemo: false,
            }),
            status: 'authenticated',
          });
        } else {
          set({ status: 'unauthenticated' });
        }
      },

      async signIn(email, password) {
        set({ status: 'loading', error: null });
        const supabase = getSupabaseBrowserClient();

        if (supabase) {
          const { data, error } = await supabase.auth.signInWithPassword({ email, password });
          if (error) {
            set({ status: 'unauthenticated', error: error.message });
            return { ok: false, error: error.message };
          }
          const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
          set({
            user: demoProfile({
              id: data.user!.id,
              email: data.user!.email ?? email,
              fullName: (meta.full_name as string) ?? email.split('@')[0],
              role: (meta.role as UserRole) ?? 'investor',
              isDemo: false,
            }),
            status: 'authenticated',
          });
          return { ok: true };
        }

        // Demo Mode
        const match = get().demoCredentials.find(
          (c) => c.email.toLowerCase() === email.trim().toLowerCase(),
        );
        if (!match || match.passwordHash !== digest(password)) {
          const message = 'Invalid email or password. Try the demo account instead.';
          set({ status: 'unauthenticated', error: message });
          return { ok: false, error: message };
        }
        set({
          user: { ...match.profile, lastSeenAt: new Date().toISOString() },
          status: 'authenticated',
          error: null,
        });
        return { ok: true };
      },

      async signUp({ email, password, fullName, role }) {
        set({ status: 'loading', error: null });
        const supabase = getSupabaseBrowserClient();

        if (supabase) {
          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { data: { full_name: fullName, role } },
          });
          if (error) {
            set({ status: 'unauthenticated', error: error.message });
            return { ok: false, error: error.message };
          }
          if (data.user) {
            set({
              user: demoProfile({
                id: data.user.id,
                email,
                fullName,
                role,
                isDemo: false,
              }),
              status: 'authenticated',
            });
          } else {
            set({ status: 'unauthenticated' });
          }
          return { ok: true };
        }

        // Demo Mode
        const exists = get().demoCredentials.some(
          (c) => c.email.toLowerCase() === email.trim().toLowerCase(),
        );
        if (exists) {
          const message = 'An account already exists for this email address.';
          set({ status: 'unauthenticated', error: message });
          return { ok: false, error: message };
        }

        const profile = demoProfile({
          id: uid('user'),
          email: email.trim(),
          fullName,
          role,
          isDemo: false,
          createdAt: new Date().toISOString(),
        });
        set((s) => ({
          demoCredentials: [
            ...s.demoCredentials,
            { email: email.trim(), passwordHash: digest(password), profile },
          ],
          user: profile,
          status: 'authenticated',
          error: null,
        }));
        return { ok: true };
      },

      async signInWithDemo() {
        set({
          user: demoProfile({ id: DEMO_USER_ID, lastSeenAt: new Date().toISOString() }),
          status: 'authenticated',
          error: null,
        });
      },

      async signInWithGoogle() {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          // Demo Mode: emulate a completed OAuth round-trip.
          set({
            user: demoProfile({
              id: 'demo-google-0001',
              email: 'alex.morgan@gmail.com',
              fullName: 'Alex Morgan',
              role: 'investor',
              isDemo: true,
            }),
            status: 'authenticated',
          });
          return { ok: true };
        }
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        return error ? { ok: false, error: error.message } : { ok: true };
      },

      async requestPasswordReset(email) {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          const known = get().demoCredentials.some(
            (c) => c.email.toLowerCase() === email.trim().toLowerCase(),
          );
          // Deliberately does not disclose whether the address exists.
          return { ok: true, error: known ? undefined : undefined };
        }
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        return error ? { ok: false, error: error.message } : { ok: true };
      },

      async updatePassword(current, next) {
        const supabase = getSupabaseBrowserClient();
        const user = get().user;
        if (!user) return { ok: false, error: 'Not signed in.' };

        if (supabase) {
          const { error } = await supabase.auth.updateUser({ password: next });
          return error ? { ok: false, error: error.message } : { ok: true };
        }

        const creds = get().demoCredentials;
        const idx = creds.findIndex((c) => c.email.toLowerCase() === user.email.toLowerCase());
        if (idx === -1) {
          // Demo account has no stored credential; accept and persist one.
          set({
            demoCredentials: [
              ...creds,
              { email: user.email, passwordHash: digest(next), profile: user },
            ],
          });
          return { ok: true };
        }
        if (creds[idx].passwordHash !== digest(current)) {
          return { ok: false, error: 'Current password is incorrect.' };
        }
        const updated = [...creds];
        updated[idx] = { ...updated[idx], passwordHash: digest(next) };
        set({ demoCredentials: updated });
        return { ok: true };
      },

      async signOut() {
        const supabase = getSupabaseBrowserClient();
        if (supabase) await supabase.auth.signOut();
        set({ user: null, status: 'unauthenticated', error: null });
      },

      updateProfile(patch) {
        const user = get().user;
        if (!user) return;
        const next = { ...user, ...patch };
        set({
          user: next,
          demoCredentials: get().demoCredentials.map((c) =>
            c.email.toLowerCase() === user.email.toLowerCase() ? { ...c, profile: next } : c,
          ),
        });
        const supabase = getSupabaseBrowserClient();
        if (supabase && patch.fullName) {
          void supabase.auth.updateUser({ data: { full_name: patch.fullName, role: next.role } });
        }
      },

      async deleteAccount() {
        const user = get().user;
        const supabase = getSupabaseBrowserClient();
        if (supabase) await supabase.auth.signOut();
        set((s) => ({
          user: null,
          status: 'unauthenticated',
          demoCredentials: user
            ? s.demoCredentials.filter((c) => c.email.toLowerCase() !== user.email.toLowerCase())
            : s.demoCredentials,
        }));
      },

      can(permission) {
        return hasPermission(get().user?.role, permission);
      },
    }),
    {
      name: 'finsphere.auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ user: s.user, demoCredentials: s.demoCredentials }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.status = state.user ? 'authenticated' : 'unauthenticated';
        }
      },
    },
  ),
);
