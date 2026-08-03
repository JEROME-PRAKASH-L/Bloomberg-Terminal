'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore, hasPermission } from '@/lib/store/auth';
import type { Permission } from '@/types/app';
import { BrandMark } from './Sidebar';

/**
 * Route protection.
 *
 * Auth state rehydrates from localStorage after mount, so the guard waits one
 * frame before deciding — otherwise a signed-in user would flash the login
 * page on every hard refresh.
 */
export function AuthGuard({
  children,
  permission,
}: {
  children: ReactNode;
  permission?: Permission;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setChecked(true), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!checked) return;
    if (!user) {
      const next = encodeURIComponent(pathname);
      router.replace(`/login?next=${next}`);
    }
  }, [checked, user, router, pathname]);

  if (!checked || !user) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-[var(--bg-base)]">
        <BrandMark />
        <span className="flex items-center gap-2 text-[12px] text-[var(--text-tertiary)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          Initialising terminal…
        </span>
      </div>
    );
  }

  if (permission && !hasPermission(user.role, permission)) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-2 px-6 text-center">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Access restricted</h2>
        <p className="max-w-md text-[12px] leading-relaxed text-[var(--text-tertiary)]">
          Your role does not include this capability. Contact an administrator if you believe this is
          an error.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
