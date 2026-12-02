import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { addProgressPhoto } from '@/lib/clients';
import { addClientPhoto, getClient } from '@/lib/repository';
import { imageContentType, isUploadedFile, MAX_UPLOAD_BYTES, saveClientFile } from '@/lib/uploads';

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
async function createPhoto(request, context) {
  const { id } = await context.params;
  const form = await request.formData();
  const input = {
    date: fieldText(form.get('date')),
    note: fieldText(form.get('note')),
  };
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 });

  const uploads = form.getAll('image').filter(isUploadedFile);
  if (uploads.length > 1) {
    return NextResponse.json({ errors: { image: 'Add one photo at a time.' } }, { status: 400 });
  }

  const upload = uploads[0];
  if (upload && upload.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { errors: { image: 'Each photo must be 8 MB or smaller.' } },
      { status: 400 },
    );
  }

  const draft = addProgressPhoto(client, input, {
    id: 'draft',
    historyId: 'draft',
    now: new Date().toISOString(),
    image: upload
      ? {
          id: 'draft',
          name: upload.name,
          type: imageContentType(upload),
          size: upload.size,
          storedName: 'draft',
        }
      : null,
  });
  if (!draft.ok || !upload) {
    const errors = draft.ok ? { image: 'Choose one progress photo.' } : draft.errors;
    return NextResponse.json({ errors }, { status: 400 });
  }

  const image = await saveClientFile(id, upload);
  const result = await addClientPhoto(id, input, image);
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, photo: result.photo }, { status: 201 });
}

export const POST = withStorage(createPhoto);
