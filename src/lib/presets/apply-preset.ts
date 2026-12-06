import type { SupabaseClient } from '@supabase/supabase-js';
import { getBusinessPreset, type BusinessPresetId } from './business-presets';

export interface ApplyPresetOptions {
  accountId: string;
  userId: string;
  presetId: BusinessPresetId;
  applyCurrency?: boolean;
}

export interface ApplyPresetSummary {
  pipelineCreated: boolean;
  stagesCreated: number;
  customFieldsCreated: number;
  customFieldsSkipped: number;
  tagsCreated: number;
  tagsSkipped: number;
  quickRepliesCreated: number;
  quickRepliesSkipped: number;
  catalogItemsCreated: number;
  catalogItemsSkipped: number;
  currencyUpdated: boolean;
}

/**
 * Idempotently seeds a multi-tenant account workspace with a vertical
 * business preset (pipeline + stages, custom fields, tags, quick replies,
 * and optional default currency). Existing items with matching names
 * (case-insensitive) are preserved and skipped.
 */
export async function applyBusinessPreset(
  supabase: SupabaseClient,
  options: ApplyPresetOptions,
): Promise<ApplyPresetSummary> {
  const preset = getBusinessPreset(options.presetId);
  if (!preset) {
    throw new Error(`Unknown business preset: ${options.presetId}`);
  }

  const { accountId, userId, applyCurrency = true } = options;

  const summary: ApplyPresetSummary = {
    pipelineCreated: false,
    stagesCreated: 0,
    customFieldsCreated: 0,
    customFieldsSkipped: 0,
    tagsCreated: 0,
    tagsSkipped: 0,
    quickRepliesCreated: 0,
    quickRepliesSkipped: 0,
    catalogItemsCreated: 0,
    catalogItemsSkipped: 0,
    currencyUpdated: false,
  };

  // 1. Pipeline + stages (skip if a pipeline with the same name already exists)
  const { data: existingPipelines, error: pipelineListErr } = await supabase
    .from('pipelines')
    .select('id, name')
    .eq('account_id', accountId);

  if (pipelineListErr) {
    throw new Error(`Failed to read pipelines: ${pipelineListErr.message}`);
  }

  const hasPipeline = (existingPipelines ?? []).some(
    (p: { name: string }) =>
      p.name.trim().toLowerCase() === preset.pipeline.name.trim().toLowerCase(),
  );

  if (!hasPipeline) {
    const { data: createdPipeline, error: pipelineCreateErr } = await supabase
      .from('pipelines')
      .insert({
        account_id: accountId,
        user_id: userId,
        name: preset.pipeline.name,
      })
      .select('id')
      .single();

    if (pipelineCreateErr || !createdPipeline) {
      throw new Error(
        `Failed to create pipeline: ${pipelineCreateErr?.message ?? 'unknown error'}`,
      );
    }

    summary.pipelineCreated = true;

    const stageRows = preset.pipeline.stages.map((stage, index) => ({
      pipeline_id: createdPipeline.id,
      name: stage.name,
      color: stage.color,
      position: index,
    }));

    if (stageRows.length > 0) {
      const { error: stagesErr } = await supabase
        .from('pipeline_stages')
        .insert(stageRows);
      if (stagesErr) {
        throw new Error(`Failed to create pipeline stages: ${stagesErr.message}`);
      }
      summary.stagesCreated = stageRows.length;
    }
  }

  // 2. Custom fields
  const { data: existingFields, error: fieldsListErr } = await supabase
    .from('custom_fields')
    .select('field_name')
    .eq('account_id', accountId);

  if (fieldsListErr) {
    throw new Error(`Failed to read custom fields: ${fieldsListErr.message}`);
  }

  const existingFieldNames = new Set(
    (existingFields ?? []).map((f: { field_name: string }) =>
      f.field_name.trim().toLowerCase(),
    ),
  );

  const fieldsToInsert = preset.customFields.filter(
    (f) => !existingFieldNames.has(f.field_name.trim().toLowerCase()),
  );
  summary.customFieldsSkipped = preset.customFields.length - fieldsToInsert.length;

  if (fieldsToInsert.length > 0) {
    const { error: fieldsInsertErr } = await supabase.from('custom_fields').insert(
      fieldsToInsert.map((f) => ({
        account_id: accountId,
        user_id: userId,
        field_name: f.field_name,
        field_type: f.field_type,
      })),
    );
    if (fieldsInsertErr) {
      throw new Error(`Failed to create custom fields: ${fieldsInsertErr.message}`);
    }
    summary.customFieldsCreated = fieldsToInsert.length;
  }

  // 3. Tags
  const { data: existingTags, error: tagsListErr } = await supabase
    .from('tags')
    .select('name')
    .eq('account_id', accountId);

  if (tagsListErr) {
    throw new Error(`Failed to read tags: ${tagsListErr.message}`);
  }

  const existingTagNames = new Set(
    (existingTags ?? []).map((t: { name: string }) => t.name.trim().toLowerCase()),
  );

  const tagsToInsert = preset.tags.filter(
    (t) => !existingTagNames.has(t.name.trim().toLowerCase()),
  );
  summary.tagsSkipped = preset.tags.length - tagsToInsert.length;

  if (tagsToInsert.length > 0) {
    const { error: tagsInsertErr } = await supabase.from('tags').insert(
      tagsToInsert.map((t) => ({
        account_id: accountId,
        user_id: userId,
        name: t.name,
        color: t.color,
      })),
    );
    if (tagsInsertErr) {
      throw new Error(`Failed to create tags: ${tagsInsertErr.message}`);
    }
    summary.tagsCreated = tagsToInsert.length;
  }

  // 4. Quick replies
  const { data: existingReplies, error: repliesListErr } = await supabase
    .from('quick_replies')
    .select('title')
    .eq('account_id', accountId);

  if (repliesListErr) {
    throw new Error(`Failed to read quick replies: ${repliesListErr.message}`);
  }

  const existingReplyTitles = new Set(
    (existingReplies ?? []).map((r: { title: string }) => r.title.trim().toLowerCase()),
  );

  const repliesToInsert = preset.quickReplies.filter(
    (r) => !existingReplyTitles.has(r.title.trim().toLowerCase()),
  );
  summary.quickRepliesSkipped = preset.quickReplies.length - repliesToInsert.length;

  if (repliesToInsert.length > 0) {
    const { error: repliesInsertErr } = await supabase.from('quick_replies').insert(
      repliesToInsert.map((r) => ({
        account_id: accountId,
        user_id: userId,
        title: r.title,
        kind: r.kind,
        content_text: r.kind === 'text' ? (r.content_text ?? null) : null,
        interactive_payload:
          r.kind === 'interactive' ? (r.interactive_payload ?? null) : null,
      })),
    );
    if (repliesInsertErr) {
      throw new Error(`Failed to create quick replies: ${repliesInsertErr.message}`);
    }
    summary.quickRepliesCreated = repliesToInsert.length;
  }

  // 5. Catalog items
  const { data: existingCatalog, error: catalogListErr } = await supabase
    .from('catalog_items')
    .select('name')
    .eq('account_id', accountId);

  if (!catalogListErr) {
    const existingCatalogNames = new Set(
      (existingCatalog ?? []).map((c: { name: string }) =>
        c.name.trim().toLowerCase(),
      ),
    );

    const catalogToInsert = preset.catalogItems.filter(
      (c) => !existingCatalogNames.has(c.name.trim().toLowerCase()),
    );
    summary.catalogItemsSkipped =
      preset.catalogItems.length - catalogToInsert.length;

    if (catalogToInsert.length > 0) {
      const { error: catalogInsertErr } = await supabase
        .from('catalog_items')
        .insert(
          catalogToInsert.map((c) => ({
            account_id: accountId,
            user_id: userId,
            name: c.name,
            category: c.category,
            price: c.price,
            currency: c.currency,
            description: c.description,
            in_stock: true,
          })),
        );
      if (catalogInsertErr) {
        throw new Error(
          `Failed to create catalog items: ${catalogInsertErr.message}`,
        );
      }
      summary.catalogItemsCreated = catalogToInsert.length;
    }
  }

  // 6. Optional default currency
  if (applyCurrency) {
    const { error: currencyErr } = await supabase
      .from('accounts')
      .update({ default_currency: preset.defaultCurrency })
      .eq('id', accountId);
    if (currencyErr) {
      throw new Error(`Failed to update account currency: ${currencyErr.message}`);
    }
    summary.currencyUpdated = true;
  }

  return summary;
}
