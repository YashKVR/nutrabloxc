import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { getClient, removeClient, updateClient, updateClientStatus } from '@/lib/repository';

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
  const body = await request.json();
  if (body && typeof body === 'object' && 'status' in body && Object.keys(body).length === 1) {
    const result = await updateClientStatus(id, body.status);
    if (!result.ok) {
      const status = result.error === 'Client not found.' ? 404 : 400;
      return NextResponse.json({ error: result.error }, { status });
    }
    return NextResponse.json({ client: result.client, changed: result.changed });
  }
  const result = await updateClient(id, body);
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, changed: result.changed });
}

/**
 * @param {Request} _request
 * @param {{ params: Promise<{ id: string }> }} context
 */
async function deleteClient(_request, context) {
  const { id } = await context.params;
  const result = await removeClient(id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 404 });
  return NextResponse.json({ client: result.client });
}

export const GET = withStorage(readClient);
export const PATCH = withStorage(patchClient);
export const DELETE = withStorage(deleteClient);
