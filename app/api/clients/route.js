import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { createClient, listClients } from '@/lib/repository';

export const GET = withStorage(async function list() {
  return NextResponse.json({ clients: await listClients() });
});

export const POST = withStorage(
  /** @param {Request} request */
  async function create(request) {
    const result = await createClient(await request.json());
    if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 });
    return NextResponse.json({ client: result.client }, { status: 201 });
  },
);
