import { NextResponse } from 'next/server';

import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/automations/admin-client';
import { validateCatalogItemInput } from '@/lib/catalog/catalog';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  let ctx;
  try {
    ctx = await requireRole('agent');
  } catch (err) {
    return toErrorResponse(err);
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  // Allow partial updates (e.g. toggling in_stock alone) or full edits.
  const { data: existing, error: fetchErr } = await supabaseAdmin()
    .from('catalog_items')
    .select('*')
    .eq('id', id)
    .eq('account_id', ctx.accountId)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: 'Catalog item not found' }, { status: 404 });
  }

  const merged: Record<string, unknown> = {
    name: body.name ?? existing.name,
    category: body.category ?? existing.category,
    price: body.price ?? existing.price,
    currency: body.currency ?? existing.currency,
    description:
      body.description !== undefined ? body.description : existing.description,
    image_url:
      body.image_url !== undefined ? body.image_url : existing.image_url,
    in_stock:
      typeof body.in_stock === 'boolean' ? body.in_stock : existing.in_stock,
  };

  const validation = validateCatalogItemInput(merged);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin()
    .from('catalog_items')
    .update(validation.data)
    .eq('id', id)
    .eq('account_id', ctx.accountId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ item: data });
}

export async function DELETE(_request: Request, context: RouteContext) {
  let ctx;
  try {
    ctx = await requireRole('agent');
  } catch (err) {
    return toErrorResponse(err);
  }

  const { id } = await context.params;
  const { error } = await supabaseAdmin()
    .from('catalog_items')
    .delete()
    .eq('id', id)
    .eq('account_id', ctx.accountId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
