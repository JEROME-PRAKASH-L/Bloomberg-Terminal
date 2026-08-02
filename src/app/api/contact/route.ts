import type { NextRequest } from 'next/server';
import { fail, ok } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

const CATEGORIES = ['support', 'sales', 'bug', 'feature', 'other'] as const;

/**
 * POST /api/contact — validates and accepts a contact submission.
 *
 * With Supabase configured this would insert into the `feedback` table; in Demo
 * Mode it validates and acknowledges so the form round-trip is genuine.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim();
    const subject = String(body.subject ?? '').trim();
    const message = String(body.message ?? '').trim();
    const category = String(body.category ?? 'other');

    const errors: string[] = [];
    if (name.length < 2) errors.push('Name must be at least 2 characters.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push('A valid email address is required.');
    if (subject.length < 3) errors.push('Subject must be at least 3 characters.');
    if (message.length < 20) errors.push('Message must be at least 20 characters.');
    if (message.length > 5000) errors.push('Message exceeds the 5,000 character limit.');
    if (!CATEGORIES.includes(category as (typeof CATEGORIES)[number])) errors.push('Unknown category.');

    if (errors.length) return fail('Validation failed.', 422, errors);

    return ok(
      {
        received: true,
        reference: `FS-${Date.now().toString(36).toUpperCase()}`,
        category,
        note: 'Submission accepted. Configure Supabase to persist feedback to the database.',
      },
      {},
      0,
    );
  } catch (error) {
    return fail('Invalid request body.', 400, error instanceof Error ? error.message : undefined);
  }
}
