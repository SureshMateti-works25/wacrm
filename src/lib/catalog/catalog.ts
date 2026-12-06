import type { CatalogItem } from '@/types';

const MEDIA_CAPTION_MAX = 1024;

export interface CatalogItemInput {
  name: string;
  category: string;
  price: number;
  currency: string;
  description: string | null;
  image_url: string | null;
  in_stock: boolean;
}

export type CatalogValidationResult =
  | { ok: true; data: CatalogItemInput }
  | { ok: false; error: string };

export function validateCatalogItemInput(
  raw: Record<string, unknown>,
): CatalogValidationResult {
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) {
    return { ok: false, error: 'Item name is required' };
  }
  if (name.length > 120) {
    return { ok: false, error: 'Item name must be 120 characters or fewer' };
  }

  const category =
    typeof raw.category === 'string' && raw.category.trim()
      ? raw.category.trim().slice(0, 60)
      : 'General';

  const parsedPrice =
    typeof raw.price === 'number'
      ? raw.price
      : typeof raw.price === 'string' && raw.price.trim() !== ''
        ? Number(raw.price)
        : 0;

  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    return { ok: false, error: 'Price must be a non-negative number' };
  }

  const currency =
    typeof raw.currency === 'string' && raw.currency.trim()
      ? raw.currency.trim().toUpperCase().slice(0, 8)
      : 'INR';

  const description =
    typeof raw.description === 'string' && raw.description.trim()
      ? raw.description.trim().slice(0, 500)
      : null;

  let image_url: string | null = null;
  if (typeof raw.image_url === 'string' && raw.image_url.trim()) {
    const trimmed = raw.image_url.trim();
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: 'Image URL must use http or https' };
      }
      image_url = parsed.toString();
    } catch {
      return { ok: false, error: 'Image URL is invalid' };
    }
  }

  const in_stock = typeof raw.in_stock === 'boolean' ? raw.in_stock : true;

  return {
    ok: true,
    data: {
      name,
      category,
      price: Math.round(parsedPrice * 100) / 100,
      currency,
      description,
      image_url,
      in_stock,
    },
  };
}

export function formatCatalogPrice(price: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: price % 1 === 0 ? 0 : 2,
    }).format(price);
  } catch {
    return `${currency} ${price}`;
  }
}

/**
 * Formats a catalog item into a clean WhatsApp message / media caption,
 * bounded to Meta's 1024-char caption limit.
 */
export function formatCatalogItemMessage(
  item: Pick<
    CatalogItem,
    'name' | 'category' | 'price' | 'currency' | 'description' | 'in_stock'
  >,
): string {
  const priceStr = formatCatalogPrice(Number(item.price), item.currency || 'INR');
  const lines = [`*${item.name}* — ${priceStr}`];

  if (item.category) {
    lines.push(`Category: ${item.category}`);
  }
  if (!item.in_stock) {
    lines.push(`Status: Currently out of stock`);
  }
  if (item.description) {
    lines.push('');
    lines.push(item.description);
  }

  const full = lines.join('\n');
  if (full.length <= MEDIA_CAPTION_MAX) return full;
  return `${full.slice(0, MEDIA_CAPTION_MAX - 1)}…`;
}
