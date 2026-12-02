import { NextResponse } from 'next/server';
import { findClientFile } from '@/lib/clients';
import { getClient } from '@/lib/repository';
import { readClientFile } from '@/lib/uploads';

/**
 * @param {Request} _request
 * @param {{ params: Promise<{ id: string, fileId: string }> }} context
 */
export async function GET(_request, context) {
  const { id, fileId } = await context.params;
  const client = getClient(id);
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 });
  const file = findClientFile(client, fileId);
  if (!file) return NextResponse.json({ error: 'File not found.' }, { status: 404 });
  const bytes = readClientFile(id, file.storedName);
  if (!bytes) return NextResponse.json({ error: 'File not found.' }, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'content-type': file.type,
      'content-disposition': `inline; filename="${file.name.replaceAll('"', '')}"`,
    },
  });
}
