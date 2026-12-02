import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { addClientProgress } from '@/lib/repository';

/**
 * @param {Request} request
 * @param {{ params: Promise<{ id: string }> }} context
 */
async function addProgress(request, context) {
  const { id } = await context.params;
  const result = await addClientProgress(id, await request.json());
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, entry: result.entry }, { status: 201 });
}

export const POST = withStorage(addProgress);
