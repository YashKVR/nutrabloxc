import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { getClient, addClientReport } from '@/lib/repository';
import { addReport } from '@/lib/clients';
import { isUploadedFile, MAX_UPLOAD_BYTES, saveClientFile } from '@/lib/uploads';

/**
 * @param {FormDataEntryValue | null} value
 */
function fieldText(value) {
  return typeof value === 'string' ? value : '';
}

/**
 * @param {Request} request
 * @param {{ params: Promise<{ id: string }> }} context
 */
async function createReport(request, context) {
  const { id } = await context.params;
  const form = await request.formData();
  const input = {
    title: fieldText(form.get('title')),
    date: fieldText(form.get('date')),
    summary: fieldText(form.get('summary')),
  };
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 });

  const uploads = form.getAll('files').filter(isUploadedFile);
  if (uploads.some((file) => file.size > MAX_UPLOAD_BYTES)) {
    return NextResponse.json(
      { errors: { files: 'Each file must be 8 MB or smaller.' } },
      { status: 400 },
    );
  }

  const draft = addReport(client, input, {
    id: 'draft',
    historyId: 'draft',
    now: new Date().toISOString(),
    files: [],
  });
  if (!draft.ok) return NextResponse.json({ errors: draft.errors }, { status: 400 });

  /** @type {import('@/lib/clients').StoredFile[]} */
  const files = [];
  for (const upload of uploads) files.push(await saveClientFile(id, upload));

  const result = await addClientReport(id, input, files);
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, report: result.report }, { status: 201 });
}

export const POST = withStorage(createReport);
