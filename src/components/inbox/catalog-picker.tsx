'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Package, Search, Send, ShoppingBag } from 'lucide-react';

import type { CatalogItem } from '@/types';
import { formatCatalogPrice } from '@/lib/catalog/catalog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CatalogPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSendItem: (item: CatalogItem) => void;
  onInsertItem: (item: CatalogItem) => void;
}

/**
 * Searchable Catalog / Menu picker for the Inbox composer.
 * Lets agents 1-click send a product card (image + formatted caption,
 * or formatted text) or insert it into the message draft for editing.
 */
export function CatalogPicker({
  open,
  onOpenChange,
  onSendItem,
  onInsertItem,
}: CatalogPickerProps) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch('/api/catalog', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) {
          setItems((data.items as CatalogItem[]) ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        (i.description ?? '').toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="size-4 text-primary" />
            Catalog &amp; Menu
          </DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sarees, curries, cylinders..."
            className="pl-8"
          />
        </div>

        <div className="max-h-[55vh] overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {items.length === 0
                ? 'No catalog items yet. Add items under Settings → Catalog & menu.'
                : 'No matching items found.'}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="size-11 shrink-0 rounded-md border border-border object-cover"
                      />
                    ) : (
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
                        <Package className="size-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-foreground">
                          {item.name}
                        </span>
                        <span className="text-xs font-semibold text-primary">
                          {formatCatalogPrice(Number(item.price), item.currency)}
                        </span>
                        {!item.in_stock ? (
                          <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                            Out of stock
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.category}
                        {item.description ? ` · ${item.description}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onInsertItem(item)}
                    >
                      Draft
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onSendItem(item)}
                      className="bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      <Send className="size-3.5" />
                      Send
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
