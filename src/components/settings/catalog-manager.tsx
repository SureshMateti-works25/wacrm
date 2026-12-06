'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  ImagePlus,
  Loader2,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';

import type { CatalogItem } from '@/types';
import { useAuth } from '@/hooks/use-auth';
import { useCan } from '@/hooks/use-can';
import { formatCatalogPrice } from '@/lib/catalog/catalog';
import {
  MEDIA_MAX_BYTES_BY_KIND,
  uploadAccountMedia,
} from '@/lib/storage/upload-media';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { SettingsPanelHead } from './settings-panel-head';

export function CatalogManager() {
  const { defaultCurrency, canEditSettings } = useAuth();
  const canSendMessages = useCan('send-messages');

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishingFlow, setPublishingFlow] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setItems((data.items as CatalogItem[]) ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  async function handleImageUpload(file: File) {
    if (file.size > MEDIA_MAX_BYTES_BY_KIND.image) {
      toast.error('Image must be 5 MB or smaller');
      return;
    }
    setUploadingImage(true);
    try {
      const { publicUrl } = await uploadAccountMedia('chat-media', file);
      setImageUrl(publicUrl);
      toast.success('Product image uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!canSendMessages || saving) return;

    setSaving(true);
    try {
      const res = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          category: category || 'General',
          price: price === '' ? 0 : Number(price),
          currency: defaultCurrency || 'INR',
          description,
          image_url: imageUrl,
          in_stock: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? 'Failed to add catalog item');
        return;
      }
      toast.success(`Added "${data.item.name}"`);
      setName('');
      setCategory('');
      setPrice('');
      setDescription('');
      setImageUrl('');
      await fetchItems();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStock(item: CatalogItem) {
    if (!canSendMessages || busyId) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/catalog/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ in_stock: !item.in_stock }),
      });
      if (!res.ok) {
        toast.error('Failed to update stock status');
        return;
      }
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, in_stock: !row.in_stock } : row,
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: CatalogItem) {
    if (!canSendMessages || busyId) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/catalog/${item.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        toast.error('Failed to delete item');
        return;
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      toast.success(`Removed "${item.name}"`);
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublishAutoFlow() {
    if (!canEditSettings || publishingFlow) return;
    setPublishingFlow(true);
    try {
      const res = await fetch('/api/catalog/auto-flow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? 'Failed to publish Auto-Menu Flow');
        return;
      }
      toast.success(
        `Auto-Menu Flow is live (${data.itemCount} items)! Trigger keywords: ${(data.keywords as string[]).join(', ')}`,
      );
    } finally {
      setPublishingFlow(false);
    }
  }

  return (
    <section className="max-w-3xl animate-in fade-in-50 space-y-4 duration-200">
      <SettingsPanelHead
        title="Catalog & menu"
        description="Manage products, saree pieces, gas cylinders, or daily curry items. Agents can send any item (with photo & price) in 1 click from the Inbox."
      />

      {canEditSettings ? (
        <Card className="border-primary/30 bg-primary-soft/20">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Sparkles className="size-4 text-primary" />
              Auto-Menu WhatsApp Flow
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Automatically reply with an interactive WhatsApp List of your
              in-stock items (up to 10) whenever a customer texts{' '}
              <strong>menu</strong>, <strong>catalog</strong>,{' '}
              <strong>book</strong>, <strong>price</strong>, or{' '}
              <strong>hi</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Click after updating items or prices to sync your live Flow.
            </p>
            <Button
              type="button"
              disabled={publishingFlow || items.filter((i) => i.in_stock).length === 0}
              onClick={handlePublishAutoFlow}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {publishingFlow ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Publishing...
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  Publish Auto-Menu Flow
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {canSendMessages ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Plus className="size-4 text-primary" />
              Add catalog item
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Items added here appear in the Inbox Catalog Picker for your team.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="catalog-name">Item name *</Label>
                  <Input
                    id="catalog-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Kanchipuram Silk Saree"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="catalog-price">
                    Price ({defaultCurrency || 'INR'})
                  </Label>
                  <Input
                    id="catalog-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="850"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="catalog-category">Category</Label>
                  <Input
                    id="catalog-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Bridal Silk / Domestic / Curries"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="catalog-image">Photo URL (optional)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="catalog-image"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://... or upload"
                    />
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImageUpload(file);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={uploadingImage}
                      onClick={() => fileRef.current?.click()}
                      title="Upload product image"
                    >
                      {uploadingImage ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <ImagePlus className="size-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="catalog-desc">Short description (optional)</Label>
                <Input
                  id="catalog-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Fabric, weight, serving size, or delivery details"
                />
              </div>

              <Button
                type="submit"
                disabled={saving || !name.trim()}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Adding...
                  </>
                ) : (
                  'Add to catalog'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base text-foreground">
            <ShoppingBag className="size-4 text-primary" />
            Saved items ({items.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No catalog items yet. Add one above or apply a preset under{' '}
              <strong>Settings → Business presets</strong>.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="size-11 shrink-0 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                        <Package className="size-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-foreground">
                          {item.name}
                        </span>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {item.category}
                        </span>
                        <span className="text-xs font-semibold text-primary">
                          {formatCatalogPrice(Number(item.price), item.currency)}
                        </span>
                      </div>
                      {item.description ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {canSendMessages ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={item.in_stock ? 'outline' : 'secondary'}
                        disabled={busyId === item.id}
                        onClick={() => handleToggleStock(item)}
                      >
                        {item.in_stock ? 'In stock' : 'Out of stock'}
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item)}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
