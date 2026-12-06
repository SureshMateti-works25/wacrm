import { NextResponse } from 'next/server';

import type { CatalogItem } from '@/types';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/automations/admin-client';
import {
  AUTO_MENU_FLOW_NAME,
  buildAutoMenuFlowSpec,
} from '@/lib/catalog/auto-menu-flow';

/**
 * POST /api/catalog/auto-flow
 *
 * Creates or updates the account's active "Auto Catalog Menu" Flow
 * from its current in-stock `catalog_items` so customers who text
 * "menu", "catalog", "book", "price", or "hi" receive an interactive
 * WhatsApp List automatically.
 */
export async function POST(request: Request) {
  let ctx;
  try {
    ctx = await requireRole('admin');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => null)) as {
    keywords?: unknown;
  } | null;

  const keywords = Array.isArray(body?.keywords)
    ? body.keywords.filter(
        (k): k is string => typeof k === 'string' && k.trim().length > 0,
      )
    : undefined;

  const admin = supabaseAdmin();

  const { data: catalogRows, error: catalogErr } = await admin
    .from('catalog_items')
    .select('*')
    .eq('account_id', ctx.accountId)
    .order('category', { ascending: true })
    .order('name', { ascending: true });

  if (catalogErr) {
    return NextResponse.json({ error: catalogErr.message }, { status: 500 });
  }

  let spec;
  try {
    spec = buildAutoMenuFlowSpec((catalogRows as CatalogItem[]) ?? [], {
      keywords,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid catalog for flow' },
      { status: 400 },
    );
  }

  // Reuse existing "Auto Catalog Menu" flow for this account if present.
  const { data: existingFlow, error: findErr } = await admin
    .from('flows')
    .select('id')
    .eq('account_id', ctx.accountId)
    .eq('name', AUTO_MENU_FLOW_NAME)
    .maybeSingle();

  if (findErr) {
    return NextResponse.json({ error: findErr.message }, { status: 500 });
  }

  let flowId: string;

  if (existingFlow?.id) {
    flowId = existingFlow.id;
    const { error: updateErr } = await admin
      .from('flows')
      .update({
        trigger_type: spec.trigger_type,
        trigger_config: spec.trigger_config,
        entry_node_id: spec.entry_node_id,
        status: 'active',
      })
      .eq('id', flowId)
      .eq('account_id', ctx.accountId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    const { error: delNodesErr } = await admin
      .from('flow_nodes')
      .delete()
      .eq('flow_id', flowId);

    if (delNodesErr) {
      return NextResponse.json({ error: delNodesErr.message }, { status: 500 });
    }
  } else {
    const { data: createdFlow, error: createErr } = await admin
      .from('flows')
      .insert({
        account_id: ctx.accountId,
        user_id: ctx.userId,
        name: spec.name,
        description:
          'Automatically replies to menu/catalog keywords with an interactive WhatsApp List of your in-stock items.',
        trigger_type: spec.trigger_type,
        trigger_config: spec.trigger_config,
        entry_node_id: spec.entry_node_id,
        status: 'active',
      })
      .select('id')
      .single();

    if (createErr || !createdFlow) {
      return NextResponse.json(
        { error: createErr?.message ?? 'Failed to create flow' },
        { status: 500 },
      );
    }
    flowId = createdFlow.id;
  }

  const { error: nodesErr } = await admin.from('flow_nodes').insert(
    spec.nodes.map((n) => ({
      flow_id: flowId,
      node_key: n.node_key,
      node_type: n.node_type,
      config: n.config,
      position_x: n.position_x,
      position_y: n.position_y,
    })),
  );

  if (nodesErr) {
    return NextResponse.json({ error: nodesErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    flowId,
    itemCount: spec.nodes
      .find((n) => n.node_key === 'catalog_menu')
      ?.config &&
      'sections' in
        (spec.nodes.find((n) => n.node_key === 'catalog_menu')?.config ?? {})
      ? (
          spec.nodes.find((n) => n.node_key === 'catalog_menu')!
            .config as { sections: Array<{ rows: unknown[] }> }
        ).sections.reduce((acc, s) => acc + s.rows.length, 0)
      : 0,
    keywords: spec.trigger_config.keywords,
  });
}
