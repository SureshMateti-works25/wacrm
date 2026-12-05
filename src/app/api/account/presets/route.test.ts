import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetCurrentAccount = vi.fn();
const mockRequireRole = vi.fn();
const mockApplyBusinessPreset = vi.fn();

vi.mock('@/lib/auth/account', () => ({
  getCurrentAccount: (...args: unknown[]) => mockGetCurrentAccount(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
  toErrorResponse: (err: unknown) => {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status: number }).status)
        : 500;
    return Response.json({ error: 'auth error' }, { status });
  },
}));

vi.mock('@/lib/automations/admin-client', () => ({
  supabaseAdmin: () => ({}),
}));

vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: () => ({ success: true, remaining: 10, reset: 0 }),
  rateLimitResponse: () => Response.json({ error: 'rate limited' }, { status: 429 }),
  RATE_LIMITS: { adminAction: { limit: 20, windowMs: 60_000 } },
}));

vi.mock('@/lib/presets/apply-preset', () => ({
  applyBusinessPreset: (...args: unknown[]) => mockApplyBusinessPreset(...args),
}));

import { GET, POST } from './route';

describe('/api/account/presets', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET returns presets for authenticated account members', async () => {
    mockGetCurrentAccount.mockResolvedValue({ accountId: 'acc-1' });
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.presets.map((p: { id: string }) => p.id)).toEqual([
      'gas_agency',
      'saree_shop',
      'curry_shop',
    ]);
  });

  it('POST rejects non-admin callers with 403', async () => {
    mockRequireRole.mockRejectedValue({ status: 403 });
    const req = new Request('http://localhost/api/account/presets', {
      method: 'POST',
      body: JSON.stringify({ presetId: 'gas_agency' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mockApplyBusinessPreset).not.toHaveBeenCalled();
  });

  it('POST rejects unknown presetId with 400', async () => {
    mockRequireRole.mockResolvedValue({
      accountId: 'acc-1',
      userId: 'user-1',
      role: 'admin',
    });
    const req = new Request('http://localhost/api/account/presets', {
      method: 'POST',
      body: JSON.stringify({ presetId: 'invalid_shop' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('POST applies valid preset and returns summary', async () => {
    mockRequireRole.mockResolvedValue({
      accountId: 'acc-1',
      userId: 'user-1',
      role: 'admin',
    });
    mockApplyBusinessPreset.mockResolvedValue({
      pipelineCreated: true,
      stagesCreated: 5,
      customFieldsCreated: 4,
      customFieldsSkipped: 0,
      tagsCreated: 4,
      tagsSkipped: 0,
      quickRepliesCreated: 3,
      quickRepliesSkipped: 0,
      currencyUpdated: true,
    });

    const req = new Request('http://localhost/api/account/presets', {
      method: 'POST',
      body: JSON.stringify({ presetId: 'saree_shop', applyCurrency: true }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.presetId).toBe('saree_shop');
    expect(body.summary.pipelineCreated).toBe(true);
    expect(mockApplyBusinessPreset).toHaveBeenCalledWith(
      {},
      {
        accountId: 'acc-1',
        userId: 'user-1',
        presetId: 'saree_shop',
        applyCurrency: true,
      },
    );
  });
});
