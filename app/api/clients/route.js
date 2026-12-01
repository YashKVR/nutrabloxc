import { NextResponse } from 'next/server';
import { createClient, listClients } from '@/lib/repository';

export async function GET() {
  return NextResponse.json({ clients: listClients() });
}

/** @param {Request} request */
export async function POST(request) {
  const result = createClient(await request.json());
  if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 });
  return NextResponse.json({ client: result.client }, { status: 201 });
}
