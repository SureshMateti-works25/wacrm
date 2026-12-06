import { describe, it, expect } from 'vitest';

import type { CatalogItem } from '@/types';
import type { SendListNodeConfig } from '@/lib/flows/types';
import {
  AUTO_MENU_FLOW_NAME,
  buildAutoMenuFlowSpec,
} from './auto-menu-flow';

function makeItem(overrides: Partial<CatalogItem> = {}): CatalogItem {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    account_id: 'acc-1',
    user_id: 'user-1',
    name: '14.2kg Domestic LPG Refill',
    category: 'Domestic',
    price: 850,
    currency: 'INR',
    description: 'Doorstep cylinder delivery',
    in_stock: true,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
    ...overrides,
  };
}

describe('buildAutoMenuFlowSpec', () => {
  it('builds a validated keyword-triggered interactive list flow from in-stock items', () => {
    const items = [
      makeItem({ id: 'a1', name: '14.2kg Domestic Refill', category: 'Domestic', price: 850 }),
      makeItem({ id: 'a2', name: '19kg Commercial Cylinder', category: 'Commercial', price: 1750 }),
      makeItem({ id: 'a3', name: 'Out Of Stock Item', in_stock: false }),
    ];

    const spec = buildAutoMenuFlowSpec(items);
    expect(spec.name).toBe(AUTO_MENU_FLOW_NAME);
    expect(spec.trigger_type).toBe('keyword');
    expect(spec.trigger_config.keywords).toContain('menu');

    const listNode = spec.nodes.find((n) => n.node_type === 'send_list');
    expect(listNode).toBeDefined();
    if (listNode?.node_type === 'send_list') {
      const cfg = listNode.config as SendListNodeConfig;
      expect(cfg.sections).toHaveLength(2);
      const totalRows = cfg.sections.reduce(
        (sum, s) => sum + s.rows.length,
        0,
      );
      expect(totalRows).toBe(2);
    }
  });

  it('caps list rows at Meta limit (10) and truncates long titles safely', () => {
    const items = Array.from({ length: 14 }, (_, idx) =>
      makeItem({
        id: `item-${idx}-uuid`,
        name: `Very Long Product Name Number ${idx} Exceeding Limit`,
        category: `Very Long Category Name ${idx % 3}`,
        description: 'D'.repeat(100),
      }),
    );

    const spec = buildAutoMenuFlowSpec(items);
    const listNode = spec.nodes.find((n) => n.node_type === 'send_list');
    if (listNode?.node_type === 'send_list') {
      const cfg = listNode.config as SendListNodeConfig;
      const totalRows = cfg.sections.reduce(
        (sum, s) => sum + s.rows.length,
        0,
      );
      expect(totalRows).toBe(10);
      for (const sec of cfg.sections) {
        expect((sec.title ?? '').length).toBeLessThanOrEqual(24);
        for (const row of sec.rows) {
          expect(row.title.length).toBeLessThanOrEqual(24);
          expect((row.description ?? '').length).toBeLessThanOrEqual(72);
        }
      }
    }
  });

  it('throws when no in-stock items exist', () => {
    expect(() =>
      buildAutoMenuFlowSpec([makeItem({ in_stock: false })]),
    ).toThrow(/at least one in-stock/i);
  });
});
