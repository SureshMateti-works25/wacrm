import { describe, it, expect } from 'vitest';

import {
  formatCatalogItemMessage,
  validateCatalogItemInput,
} from './catalog';

describe('validateCatalogItemInput', () => {
  it('accepts valid catalog item input with defaults', () => {
    const res = validateCatalogItemInput({
      name: '  Kanchipuram Silk Saree ',
      price: '8500',
      category: 'Bridal Silk',
      image_url: 'https://example.com/saree.jpg',
    });

    expect(res).toEqual({
      ok: true,
      data: {
        name: 'Kanchipuram Silk Saree',
        category: 'Bridal Silk',
        price: 8500,
        currency: 'INR',
        description: null,
        image_url: 'https://example.com/saree.jpg',
        in_stock: true,
      },
    });
  });

  it('rejects empty name, negative price, or non-http image URL', () => {
    expect(validateCatalogItemInput({ name: '   ' }).ok).toBe(false);
    expect(validateCatalogItemInput({ name: 'Curry', price: -5 }).ok).toBe(false);
    expect(
      validateCatalogItemInput({ name: 'Curry', image_url: 'ftp://bad.test/a.png' }).ok,
    ).toBe(false);
  });
});

describe('formatCatalogItemMessage', () => {
  it('formats product card with price, category, and description', () => {
    const msg = formatCatalogItemMessage({
      name: '14.2kg Domestic LPG Refill',
      category: 'Domestic',
      price: 850,
      currency: 'INR',
      description: 'Doorstep delivery included.',
      in_stock: true,
    });

    expect(msg).toContain('*14.2kg Domestic LPG Refill*');
    expect(msg).toContain('850');
    expect(msg).toContain('Category: Domestic');
    expect(msg).toContain('Doorstep delivery included.');
  });

  it('flags out-of-stock items and caps length at 1024 chars', () => {
    const msg = formatCatalogItemMessage({
      name: 'Special Saree',
      category: 'Silk',
      price: 5000,
      currency: 'INR',
      description: 'a'.repeat(1200),
      in_stock: false,
    });

    expect(msg).toContain('Currently out of stock');
    expect(msg.length).toBeLessThanOrEqual(1024);
  });
});
