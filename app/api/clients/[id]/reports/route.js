import { NextResponse } from 'next/server';
import { addClientReport } from '@/lib/repository';

/**
 * @param {Request} request
 * @param {{ params: Promise<{ id: string }> }} context
 */
export async function POST(request, context) {
  const { id } = await context.params;
  const result = addClientReport(id, await request.json());
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, report: result.report }, { status: 201 });
}
