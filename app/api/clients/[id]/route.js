import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { getClient, updateClient } from '@/lib/repository';

/**
 * @param {Request} _request
 * @param {{ params: Promise<{ id: string }> }} context
 */
async function readClient(_request, context) {
  const { id } = await context.params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 });
  return NextResponse.json({ client });
}

/**
 * @param {Request} request
 * @param {{ params: Promise<{ id: string }> }} context
 */
async function patchClient(request, context) {
  const { id } = await context.params;
  const result = await updateClient(id, await request.json());
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, changed: result.changed });
}

export const GET = withStorage(readClient);
export const PATCH = withStorage(patchClient);
