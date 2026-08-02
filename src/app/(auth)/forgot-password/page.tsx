'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { useAuthStore } from '@/lib/store/auth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function ForgotPasswordPage() {
  const requestReset = useAuthStore((s) => s.requestPasswordReset);
  const demoMode = useAuthStore((s) => s.demoMode);

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      return setError('Enter a valid email address.');
    }

    setLoading(true);
    const result = await requestReset(email.trim());
    setLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not send the reset email.');
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--up)_40%,transparent)] bg-up-soft">
          <CheckCircle2 className="h-6 w-6 text-[var(--up)]" aria-hidden />
        </div>
        <h1 className="text-[20px] font-bold text-[var(--text-primary)]">Check your inbox</h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--text-tertiary)]">
          If an account exists for <span className="font-medium text-[var(--text-primary)]">{email}</span>, we have
          sent a link to reset your password. The link expires in 60 minutes.
        </p>

        {demoMode && (
          <p className="mt-4 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
            You are running in Demo Mode, so no email is actually sent. Credentials are stored locally in this
            browser. Use the demo terminal on the sign-in page for immediate access.
          </p>
        )}

        <div className="mt-5 space-y-2">
          <Link href="/login">
            <Button variant="primary" size="lg" fullWidth>Return to sign in</Button>
          </Link>
          <Button variant="ghost" size="sm" fullWidth onClick={() => setSent(false)}>
            Use a different email address
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Link href="/login" className="mb-4 inline-flex items-center gap-1 text-[12px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-3 w-3" aria-hidden />
        Back to sign in
      </Link>

      <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">Reset your password</h1>
      <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-tertiary)]">
        Enter the email address associated with your account and we will send you a link to set a new password.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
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

        {error && (
          <p role="alert" className="rounded border border-[color-mix(in_srgb,var(--down)_40%,transparent)] bg-down-soft px-2.5 py-2 text-[11.5px] text-down">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          Send reset link
        </Button>
      </form>

      <p className="mt-5 text-center text-[12px] text-[var(--text-tertiary)]">
        Remembered it?{' '}
        <Link href="/login" className="font-semibold text-[var(--accent)] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
