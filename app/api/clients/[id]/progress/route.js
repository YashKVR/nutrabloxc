import { NextResponse } from 'next/server';
import { addClientProgress } from '@/lib/repository';

/**
 * @param {Request} request
 * @param {{ params: Promise<{ id: string }> }} context
 */
export async function POST(request, context) {
  const { id } = await context.params;
  const result = addClientProgress(id, await request.json());
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, entry: result.entry }, { status: 201 });
}
