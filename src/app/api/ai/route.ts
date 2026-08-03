import type { NextRequest } from 'next/server';
import { askFinSphereAI, SUGGESTED_PROMPTS } from '@/lib/ai/engine';
import { fail, ok } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

/** GET /api/ai — the suggested prompt library. */
export async function GET() {
  return ok({ prompts: SUGGESTED_PROMPTS }, { count: SUGGESTED_PROMPTS.length }, 3600);
}

/**
 * POST /api/ai  { message, context? }
 *
 * Server-side entry point for the assistant. The UI calls the engine directly
 * for latency, but exposing it here lets external tooling — or a future
 * streaming implementation — use the same analysis layer.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { message?: string; currentSymbol?: string | null };
    const message = body.message?.trim();
    if (!message) return fail('A message is required.', 400);
    if (message.length > 2000) return fail('Message exceeds the 2,000 character limit.', 400);

    const response = askFinSphereAI(message, { currentSymbol: body.currentSymbol ?? null });
    return ok(response, {}, 0);
  } catch (error) {
    return fail('Assistant request failed.', 500, error instanceof Error ? error.message : undefined);
  }
}
