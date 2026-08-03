'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Lock, Mail, Zap } from 'lucide-react';
import { useAuthStore } from '@/lib/store/auth';
import { useUiStore } from '@/lib/store/ui';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GoogleButton } from '@/components/layout/GoogleButton';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="text-[12px] text-[var(--text-tertiary)]">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') ?? '/dashboard';

  const signIn = useAuthStore((s) => s.signIn);
  const signInWithDemo = useAuthStore((s) => s.signInWithDemo);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const toast = useUiStore((s) => s.toast);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!email.trim()) return setError('Enter your email address.');
    if (!password) return setError('Enter your password.');

    setLoading(true);
    const result = await signIn(email, password);
    setLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not sign in.');
      return;
    }
    toast({ title: 'Welcome back', description: 'Terminal session started.', variant: 'success' });
    router.push(next);
  }

  async function handleDemo() {
    setDemoLoading(true);
    await signInWithDemo();
    toast({
      title: 'Demo terminal launched',
      description: 'Signed in as Alex Morgan with a pre-populated workspace.',
      variant: 'success',
    });
    router.push(next);
  }

  async function handleGoogle() {
    const result = await signInWithGoogle();
    if (!result.ok) {
      setError(result.error ?? 'Google sign-in is unavailable.');
      return;
    }
    toast({ title: 'Signed in with Google', variant: 'success' });
    router.push(next);
  }

  return (
    <div>
      <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">Sign in</h1>
      <p className="mt-1 text-[12.5px] text-[var(--text-tertiary)]">
        Access your terminal workspace, portfolios and research.
      </p>

      {/* Demo entry — the primary path for evaluators */}
      <button
        type="button"
        onClick={handleDemo}
        disabled={demoLoading}
        className="mt-5 flex w-full items-center gap-3 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3 text-left transition-all hover:brightness-110 disabled:opacity-60"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)]">
          <Zap className="h-4 w-4 text-[#12141a]" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-[var(--accent)]">Launch Demo Terminal</span>
          <span className="block text-[11px] leading-snug text-[var(--text-secondary)]">
            Instant access with a funded portfolio, watchlists and alerts. No registration.
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden />
      </button>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-[var(--border-subtle)]" />
        <span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">or sign in</span>
        <span className="h-px flex-1 bg-[var(--border-subtle)]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <Input
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          leftIcon={<Mail className="h-3.5 w-3.5" />}
          sizeVariant="lg"
        />

        <div>
          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            leftIcon={<Lock className="h-3.5 w-3.5" />}
            sizeVariant="lg"
          />
          <div className="mt-1.5 flex justify-end">
            <Link href="/forgot-password" className="text-[11.5px] text-[var(--accent)] hover:underline">
              Forgot your password?
            </Link>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded border border-[color-mix(in_srgb,var(--down)_40%,transparent)] bg-down-soft px-2.5 py-2 text-[11.5px] text-down">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          Sign in to terminal
        </Button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 bg-[var(--border-subtle)]" />
        <span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">or continue with</span>
        <span className="h-px flex-1 bg-[var(--border-subtle)]" />
      </div>

      <GoogleButton onClick={handleGoogle} label="Continue with Google" />

      <p className="mt-5 text-center text-[12px] text-[var(--text-tertiary)]">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="font-semibold text-[var(--accent)] hover:underline">
          Create one free
        </Link>
      </p>
    </div>
  );
}
