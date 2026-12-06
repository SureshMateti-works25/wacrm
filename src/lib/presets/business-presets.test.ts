import { describe, it, expect, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';

import { validateInteractivePayload } from '@/lib/whatsapp/interactive';
import {
  BUSINESS_PRESETS,
  getBusinessPreset,
} from './business-presets';
import { applyBusinessPreset } from './apply-preset';

describe('BUSINESS_PRESETS', () => {
  it('includes gas_agency, saree_shop, and curry_shop presets', () => {
    const ids = BUSINESS_PRESETS.map((p) => p.id);
    expect(ids).toEqual(['gas_agency', 'saree_shop', 'curry_shop']);
  });

  it('has valid interactive payloads and non-empty stages, fields, tags, and catalog items', () => {
    for (const preset of BUSINESS_PRESETS) {
      expect(preset.pipeline.stages.length).toBeGreaterThanOrEqual(3);
      expect(preset.customFields.length).toBeGreaterThanOrEqual(3);
      expect(preset.tags.length).toBeGreaterThanOrEqual(3);
      expect(preset.quickReplies.length).toBeGreaterThanOrEqual(2);
      expect(preset.catalogItems.length).toBeGreaterThanOrEqual(2);

      for (const qr of preset.quickReplies) {
        if (qr.kind === 'interactive') {
          expect(qr.interactive_payload).toBeDefined();
          const res = validateInteractivePayload(qr.interactive_payload);
          expect(res).toEqual({ ok: true });
        } else {
          expect(qr.content_text?.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('looks up presets by id and returns undefined for unknown ids', () => {
    expect(getBusinessPreset('gas_agency')?.name).toContain('Gas Agency');
    expect(getBusinessPreset('unknown')).toBeUndefined();
  });
});

function createMockSupabase(existing?: {
  pipelines?: { id: string; name: string }[];
  custom_fields?: { field_name: string }[];
  tags?: { name: string }[];
  quick_replies?: { title: string }[];
  catalog_items?: { name: string }[];
}) {
  const inserts: Record<string, unknown[]> = {};
  const updates: Record<string, unknown[]> = {};

  const makeTable = (table: string) => ({
    select: () => ({
      eq: async () => ({
        data:
          (existing?.[table as keyof typeof existing] as unknown[]) ?? [],
        error: null,
      }),
    }),
    insert: (rows: unknown) => {
      inserts[table] = inserts[table] ?? [];
      const arr = Array.isArray(rows) ? rows : [rows];
      inserts[table].push(...arr);
      return {
        select: () => ({
          single: async () => ({ data: { id: `${table}-new-1` }, error: null }),
        }),
        then: (resolve: (val: { error: null }) => void) =>
          resolve({ error: null }),
      };
    },
    update: (payload: unknown) => {
      updates[table] = updates[table] ?? [];
      updates[table].push(payload);
      return {
        eq: async () => ({ error: null }),
      };
    },
  });

  const client = {
    from: vi.fn((table: string) => makeTable(table)),
  } as unknown as SupabaseClient;

  return { client, inserts, updates };
}

describe('applyBusinessPreset', () => {
  it('seeds pipeline, stages, custom fields, tags, quick replies, and currency on an empty account', async () => {
    const { client, inserts, updates } = createMockSupabase();
    const summary = await applyBusinessPreset(client, {
      accountId: 'acc-1',
      userId: 'user-1',
      presetId: 'gas_agency',
      applyCurrency: true,
    });

    expect(summary).toEqual({
      pipelineCreated: true,
      stagesCreated: 5,
      customFieldsCreated: 4,
      customFieldsSkipped: 0,
      tagsCreated: 4,
      tagsSkipped: 0,
      quickRepliesCreated: 3,
      quickRepliesSkipped: 0,
      catalogItemsCreated: 3,
      catalogItemsSkipped: 0,
      currencyUpdated: true,
    });
    expect(inserts.pipelines).toHaveLength(1);
    expect(inserts.pipeline_stages).toHaveLength(5);
    expect(inserts.custom_fields).toHaveLength(4);
    expect(inserts.tags).toHaveLength(4);
    expect(inserts.quick_replies).toHaveLength(3);
    expect(inserts.catalog_items).toHaveLength(3);
    expect(updates.accounts).toEqual([{ default_currency: 'INR' }]);
  });

  it('skips existing items case-insensitively and preserves workspace data', async () => {
    const { client, inserts } = createMockSupabase({
      pipelines: [{ id: 'p-1', name: 'daily orders' }],
      custom_fields: [{ field_name: 'spice level' }],
      tags: [{ name: 'REGULAR' }],
      quick_replies: [{ title: 'order ready' }],
      catalog_items: [{ name: 'chicken curry family pack' }],
    });

    const summary = await applyBusinessPreset(client, {
      accountId: 'acc-1',
      userId: 'user-1',
      presetId: 'curry_shop',
      applyCurrency: false,
    });

    expect(summary).toEqual({
      pipelineCreated: false,
      stagesCreated: 0,
      customFieldsCreated: 3,
      customFieldsSkipped: 1,
      tagsCreated: 3,
      tagsSkipped: 1,
      quickRepliesCreated: 2,
      quickRepliesSkipped: 1,
      catalogItemsCreated: 2,
      catalogItemsSkipped: 1,
      currencyUpdated: false,
    });
    expect(inserts.pipelines).toBeUndefined();
    expect(inserts.pipeline_stages).toBeUndefined();
    expect(inserts.custom_fields).toHaveLength(3);
    expect(inserts.tags).toHaveLength(3);
    expect(inserts.quick_replies).toHaveLength(2);
    expect(inserts.catalog_items).toHaveLength(2);
  });
});
