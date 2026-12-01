import { NextResponse } from 'next/server';
import { getClient, updateClient } from '@/lib/repository';

/**
 * @param {Request} _request
 * @param {{ params: Promise<{ id: string }> }} context
 */
export async function GET(_request, context) {
  const { id } = await context.params;
  const client = getClient(id);
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 });
  return NextResponse.json({ client });
}

/**
 * @param {Request} request
 * @param {{ params: Promise<{ id: string }> }} context
 */
export async function PATCH(request, context) {
  const { id } = await context.params;
  const result = updateClient(id, await request.json());
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, changed: result.changed });
}
