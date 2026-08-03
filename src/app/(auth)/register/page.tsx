'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Lock, Mail, User, Zap } from 'lucide-react';
import type { UserRole } from '@/types/app';
import { useAuthStore, ROLE_LABELS, ROLE_DESCRIPTIONS } from '@/lib/store/auth';
import { useUiStore } from '@/lib/store/ui';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GoogleButton } from '@/components/layout/GoogleButton';
import { cn } from '@/lib/utils/cn';

const ROLES: UserRole[] = ['investor', 'analyst', 'portfolio_manager', 'admin'];

/** Password strength on a 0-4 scale with an explanatory label. */
function scorePassword(pw: string): { score: number; label: string; tone: string } {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;

  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  const tones = ['var(--down)', 'var(--down)', '#f59e0b', '#84cc16', 'var(--up)'];
  return { score, label: labels[score], tone: tones[score] };
}

export default function RegisterPage() {
  const router = useRouter();
  const signUp = useAuthStore((s) => s.signUp);
  const signInWithDemo = useAuthStore((s) => s.signInWithDemo);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const toast = useUiStore((s) => s.toast);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState<UserRole>('investor');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => scorePassword(password), [password]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) return setError('Enter your full name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    if (!accepted) return setError('You must accept the terms to create an account.');

    setLoading(true);
    const result = await signUp({ email: email.trim(), password, fullName: fullName.trim(), role });
    setLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not create your account.');
      return;
    }
    toast({
      title: 'Account created',
      description: `Welcome to FinSphere Pro, ${fullName.split(' ')[0]}.`,
      variant: 'success',
    });
    router.push('/dashboard');
  }

  return (
    <div>
      <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">Create your account</h1>
      <p className="mt-1 text-[12.5px] text-[var(--text-tertiary)]">
        Free forever. No credit card required.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
        <Input
          label="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Alex Morgan"
          autoComplete="name"
          leftIcon={<User className="h-3.5 w-3.5" />}
          sizeVariant="lg"
        />

        <Input
          label="Email address"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          leftIcon={<Mail className="h-3.5 w-3.5" />}
          sizeVariant="lg"
        />

        <div>
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            leftIcon={<Lock className="h-3.5 w-3.5" />}
            sizeVariant="lg"
          />
          {password && (
            <div className="mt-1.5">
              <div className="flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="h-0.5 flex-1 rounded-full transition-colors"
                    style={{ background: i < strength.score ? strength.tone : 'var(--border-strong)' }}
                  />
                ))}
              </div>
              <p className="mt-1 text-[10.5px]" style={{ color: strength.tone }}>
                {strength.label}
                {strength.score < 3 && ' — mix upper and lower case, numbers and symbols'}
              </p>
            </div>
          )}
        </div>

        <Input
          label="Confirm password"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          leftIcon={<Lock className="h-3.5 w-3.5" />}
          sizeVariant="lg"
          error={confirm && password !== confirm ? 'Passwords do not match.' : undefined}
        />

        <div>
          <p className="mb-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
            How will you use FinSphere Pro?
          </p>
          <div className="grid gap-1.5">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={cn(
                  'flex items-start gap-2 rounded border p-2 text-left transition-colors',
                  role === r
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel-2)] hover:border-[var(--border-strong)]',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border',
                    role === r ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--border-strong)]',
                  )}
                >
                  {role === r && <Check className="h-2 w-2 text-black" aria-hidden />}
                </span>
                <span className="min-w-0">
                  <span className={cn('block text-[12px] font-semibold', role === r ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]')}>
                    {ROLE_LABELS[r]}
                  </span>
                  <span className="block text-[10.5px] leading-snug text-[var(--text-tertiary)]">
                    {ROLE_DESCRIPTIONS[r]}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-start gap-2 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-3 w-3 shrink-0 accent-[var(--accent)]"
          />
          <span>
            I accept the{' '}
            <Link href="/terms" className="text-[var(--accent)] hover:underline">Terms &amp; Conditions</Link> and{' '}
            <Link href="/privacy" className="text-[var(--accent)] hover:underline">Privacy Policy</Link>, and I
            understand this platform uses simulated market data for educational purposes.
          </span>
        </label>

        {error && (
          <p role="alert" className="rounded border border-[color-mix(in_srgb,var(--down)_40%,transparent)] bg-down-soft px-2.5 py-2 text-[11.5px] text-down">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          Create free account
        </Button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 bg-[var(--border-subtle)]" />
        <span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">or</span>
        <span className="h-px flex-1 bg-[var(--border-subtle)]" />
      </div>

      <div className="space-y-2">
        <GoogleButton
          onClick={async () => {
            const result = await signInWithGoogle();
            if (result.ok) router.push('/dashboard');
            else setError(result.error ?? 'Google sign-in is unavailable.');
          }}
          label="Sign up with Google"
        />
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          leftIcon={<Zap className="h-3.5 w-3.5" />}
          onClick={async () => {
            await signInWithDemo();
            toast({ title: 'Demo terminal launched', variant: 'success' });
            router.push('/dashboard');
          }}
        >
          Skip — explore the demo terminal
        </Button>
      </div>

      <p className="mt-5 text-center text-[12px] text-[var(--text-tertiary)]">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-[var(--accent)] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
