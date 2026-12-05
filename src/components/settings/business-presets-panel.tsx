'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Flame,
  Loader2,
  Shield,
  Sparkles,
  Store,
  UtensilsCrossed,
} from 'lucide-react';

import { useAuth } from '@/hooks/use-auth';
import {
  BUSINESS_PRESETS,
  type BusinessPresetId,
} from '@/lib/presets/business-presets';
import type { ApplyPresetSummary } from '@/lib/presets/apply-preset';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { SettingsPanelHead } from './settings-panel-head';
import { SettingsChip } from './settings-chip';

const PRESET_ICONS: Record<BusinessPresetId, typeof Flame> = {
  gas_agency: Flame,
  saree_shop: Sparkles,
  curry_shop: UtensilsCrossed,
};

export function BusinessPresetsPanel() {
  const { canEditSettings, refreshProfile } = useAuth();
  const [applyCurrency, setApplyCurrency] = useState(true);
  const [applyingId, setApplyingId] = useState<BusinessPresetId | null>(null);
  const [lastResult, setLastResult] = useState<{
    presetId: BusinessPresetId;
    summary: ApplyPresetSummary;
  } | null>(null);

  async function handleApply(presetId: BusinessPresetId) {
    if (!canEditSettings || applyingId) return;
    setApplyingId(presetId);

    try {
      const res = await fetch('/api/account/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presetId, applyCurrency }),
      });

      const json = (await res.json().catch(() => null)) as {
        error?: string;
        summary?: ApplyPresetSummary;
      } | null;

      if (!res.ok || !json?.summary) {
        toast.error(json?.error ?? 'Failed to apply business preset');
        return;
      }

      setLastResult({ presetId, summary: json.summary });
      if (json.summary.currencyUpdated) {
        await refreshProfile();
      }

      const createdTotal =
        (json.summary.pipelineCreated ? 1 : 0) +
        json.summary.customFieldsCreated +
        json.summary.tagsCreated +
        json.summary.quickRepliesCreated;

      toast.success(
        createdTotal > 0
          ? `Applied preset (${createdTotal} new workspace items added)`
          : 'Preset already applied — all items already exist',
      );
    } catch {
      toast.error('Network error while applying preset');
    } finally {
      setApplyingId(null);
    }
  }

  return (
    <section className="max-w-3xl animate-in fade-in-50 space-y-4 duration-200">
      <SettingsPanelHead
        title="Business presets"
        description="Seed this client workspace with an industry-ready pipeline, contact fields, tags, and interactive WhatsApp quick replies. Safe to run multiple times — existing items are kept."
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base text-foreground">
            <Store className="size-4 text-primary" />
            Multi-tenant workspace templates
            <SettingsChip variant="admin" className="font-medium">
              <Shield />
              Admin
            </SettingsChip>
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Choose a business vertical for this client account. You can still
            customize stages, fields, and quick replies afterward.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              checked={applyCurrency}
              onChange={(e) => setApplyCurrency(e.target.checked)}
              disabled={!canEditSettings}
              className="size-4 rounded border-border accent-primary"
            />
            <span>Set workspace default currency to INR (₹)</span>
          </label>

          <div className="grid gap-4 md:grid-cols-3">
            {BUSINESS_PRESETS.map((preset) => {
              const Icon = PRESET_ICONS[preset.id];
              const isBusy = applyingId === preset.id;
              const isDone = lastResult?.presetId === preset.id;

              return (
                <div
                  key={preset.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                        <Icon className="size-4" />
                      </span>
                      {isDone ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" />
                          Applied
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <h3 className="font-semibold text-foreground">
                        {preset.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {preset.tagline}
                      </p>
                    </div>

                    <ul className="space-y-1 text-xs text-muted-foreground">
                      <li>
                        • Pipeline: <strong className="text-foreground">{preset.pipeline.name}</strong> ({preset.pipeline.stages.length} stages)
                      </li>
                      <li>• {preset.customFields.length} custom contact fields</li>
                      <li>• {preset.tags.length} customer tags</li>
                      <li>• {preset.quickReplies.length} quick replies (incl. interactive menu)</li>
                    </ul>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={!canEditSettings || applyingId !== null}
                    onClick={() => handleApply(preset.id)}
                    className="mt-4 w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        Applying...
                      </>
                    ) : (
                      'Apply preset'
                    )}
                  </Button>
                </div>
              );
            })}
          </div>

          {!canEditSettings ? (
            <p className="text-xs text-muted-foreground">
              Only workspace admins or owners can apply a business preset.
            </p>
          ) : null}

          {lastResult ? (
            <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Last applied summary:</strong>{' '}
              Pipeline {lastResult.summary.pipelineCreated ? 'created' : 'already existed'} (
              {lastResult.summary.stagesCreated} stages),{' '}
              {lastResult.summary.customFieldsCreated} fields added (
              {lastResult.summary.customFieldsSkipped} skipped),{' '}
              {lastResult.summary.tagsCreated} tags added (
              {lastResult.summary.tagsSkipped} skipped),{' '}
              {lastResult.summary.quickRepliesCreated} quick replies added (
              {lastResult.summary.quickRepliesSkipped} skipped).
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
