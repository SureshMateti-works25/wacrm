import { NextResponse } from 'next/server';

import {
  getCurrentAccount,
  requireRole,
  toErrorResponse,
} from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/automations/admin-client';
import { validateCatalogItemInput } from '@/lib/catalog/catalog';

export async function GET(request: Request) {
  try {
    const { supabase } = await getCurrentAccount();
    const { searchParams } = new URL(request.url);
    const inStockOnly = searchParams.get('in_stock') === 'true';

    let query = supabase
      .from('catalog_items')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (inStockOnly) {
      query = query.eq('in_stock', true);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ items: data ?? [] });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  let ctx;
  try {
    ctx = await requireRole('agent');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const validation = validateCatalogItemInput(body);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin()
    .from('catalog_items')
    .insert({
      account_id: ctx.accountId,
      user_id: ctx.userId,
      ...validation.data,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ item: data }, { status: 201 });
}
