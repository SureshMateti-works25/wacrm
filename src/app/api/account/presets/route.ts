import { NextResponse } from 'next/server';

import {
  getCurrentAccount,
  requireRole,
  toErrorResponse,
} from '@/lib/auth/account';
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMITS,
} from '@/lib/rate-limit';
import { supabaseAdmin } from '@/lib/automations/admin-client';
import {
  BUSINESS_PRESETS,
  getBusinessPreset,
} from '@/lib/presets/business-presets';
import { applyBusinessPreset } from '@/lib/presets/apply-preset';

export async function GET() {
  try {
    await getCurrentAccount();
    return NextResponse.json({ presets: BUSINESS_PRESETS });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireRole('admin');

    const limit = checkRateLimit(
      `admin:preset:${ctx.userId}`,
      RATE_LIMITS.adminAction,
    );
    if (!limit.success) return rateLimitResponse(limit);

    const body = (await request.json().catch(() => null)) as {
      presetId?: unknown;
      applyCurrency?: unknown;
    } | null;

    if (!body || typeof body.presetId !== 'string') {
      return NextResponse.json(
        { error: 'presetId is required' },
        { status: 400 },
      );
    }

    const preset = getBusinessPreset(body.presetId);
    if (!preset) {
      return NextResponse.json(
        { error: `Unknown preset: ${body.presetId}` },
        { status: 400 },
      );
    }

    const applyCurrency =
      typeof body.applyCurrency === 'boolean' ? body.applyCurrency : true;

    const summary = await applyBusinessPreset(supabaseAdmin(), {
      accountId: ctx.accountId,
      userId: ctx.userId,
      presetId: preset.id,
      applyCurrency,
    });

    return NextResponse.json({
      ok: true,
      presetId: preset.id,
      summary,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
