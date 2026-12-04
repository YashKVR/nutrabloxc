// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GET as listClients, POST as createClient } from '../app/api/clients/route.js';
import {
  DELETE as deleteClient,
  GET as getClient,
  PATCH as updateClient,
} from '../app/api/clients/[id]/route.js';
import { GET as getFile } from '../app/api/clients/[id]/files/[fileId]/route.js';
import { POST as addMealPlan } from '../app/api/clients/[id]/meal-plans/route.js';
import { PATCH as patchMealPlan } from '../app/api/clients/[id]/meal-plans/[planId]/route.js';
import { GET as getMealPlanPdf } from '../app/api/clients/[id]/meal-plans/[planId]/pdf/route.js';
import { POST as addPhoto } from '../app/api/clients/[id]/photos/route.js';
import { POST as addProgress } from '../app/api/clients/[id]/progress/route.js';
import { POST as addReport } from '../app/api/clients/[id]/reports/route.js';
import { MAX_UPLOAD_BYTES } from '../lib/uploads.js';
import { useTempDatabase } from './temp-db.js';

/**
 * @param {string} url
 * @param {string} method
 * @param {Record<string, unknown>} [body]
 */
function request(url, method, body) {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
}

/** @param {string} id */
function context(id) {
  return { params: Promise.resolve({ id }) };
}

/**
 * @param {string} id
 * @param {string} fileId
 */
function fileContext(id, fileId) {
  return { params: Promise.resolve({ id, fileId }) };
}

/**
 * @param {string} url
 * @param {Record<string, string | Blob | Array<string | Blob>>} fields
 */
function formRequest(url, fields) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    const entries = Array.isArray(value) ? value : [value];
    for (const entry of entries) form.append(key, entry);
  }
  return new Request(url, { method: 'POST', body: form });
}

describe('client routes', () => {
  useTempDatabase();

  it('creates and reads clients', async () => {
    const invalid = await createClient(
      request('http://localhost/api/clients', 'POST', { fullName: '' }),
    );
    expect(invalid.status).toBe(400);

    const created = await createClient(
      request('http://localhost/api/clients', 'POST', { fullName: 'Asha Mehta', goal: 'Fat loss' }),
    );
    expect(created.status).toBe(201);
    const { client } = await created.json();

    const list = await listClients();
    expect((await list.json()).clients).toHaveLength(1);

    const missing = await getClient(
      request('http://localhost/api/clients/missing', 'GET'),
      context('missing'),
    );
    expect(missing.status).toBe(404);
    const found = await getClient(
      request(`http://localhost/api/clients/${client.id}`, 'GET'),
      context(client.id),
    );
    expect((await found.json()).client.fullName).toBe('Asha Mehta');

    const absent = await updateClient(
      request('http://localhost/api/clients/missing', 'PATCH', { fullName: 'Asha' }),
      context('missing'),
    );
    expect(absent.status).toBe(404);
    const bad = await updateClient(
      request(`http://localhost/api/clients/${client.id}`, 'PATCH', { fullName: '' }),
      context(client.id),
    );
    expect(bad.status).toBe(400);
    const same = await updateClient(
      request(`http://localhost/api/clients/${client.id}`, 'PATCH', {
        fullName: 'Asha Mehta',
        goal: 'Fat loss',
      }),
      context(client.id),
    );
    expect(same.status).toBe(200);
    expect((await same.json()).changed).toBe(false);
    const renamed = await updateClient(
      request(`http://localhost/api/clients/${client.id}`, 'PATCH', {
        fullName: 'Asha Shah',
        goal: 'Fat loss',
      }),
      context(client.id),
    );
    expect((await renamed.json()).client.fullName).toBe('Asha Shah');
  });

  it('rejects and stores progress and reports', async () => {
    const created = await createClient(
      request('http://localhost/api/clients', 'POST', { fullName: 'Asha Mehta' }),
    );
    const { client } = await created.json();

    expect(
      (
        await addProgress(
          request('http://localhost/api/clients/missing/progress', 'POST', {
            date: '2026-01-01',
            weightKg: '70',
          }),
          context('missing'),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await addProgress(
          request(`http://localhost/api/clients/${client.id}/progress`, 'POST', {
            date: '',
            weightKg: '',
          }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    const progress = await addProgress(
      request(`http://localhost/api/clients/${client.id}/progress`, 'POST', {
        date: '2026-01-10',
        weightKg: '72.5',
      }),
      context(client.id),
    );
    expect(progress.status).toBe(201);

    expect(
      (
        await addReport(
          formRequest('http://localhost/api/clients/missing/reports', {
            title: 'Week 1',
            date: '2026-01-10',
            summary: 'Ok',
          }),
          context('missing'),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await addReport(
          formRequest(`http://localhost/api/clients/${client.id}/reports`, {
            title: '',
            date: '',
            summary: '',
          }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    const labs = new File(['lab results'], 'labs.pdf', { type: 'application/pdf' });
    const notes = new File(['session notes'], 'notes.txt', { type: 'text/plain' });
    const report = await addReport(
      formRequest(`http://localhost/api/clients/${client.id}/reports`, {
        title: 'Week 4',
        date: '2026-02-10',
        summary: 'Protein target met',
        files: [labs, notes, new File([], 'empty.txt')],
      }),
      context(client.id),
    );
    expect(report.status).toBe(201);
    const saved = await report.json();
    expect(saved.report.title).toBe('Week 4');
    expect(saved.report.files).toHaveLength(2);

    const tooBig = await addReport(
      formRequest(`http://localhost/api/clients/${client.id}/reports`, {
        title: 'Week 5',
        date: '2026-02-11',
        summary: 'Too big',
        files: [new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'big.pdf')],
      }),
      context(client.id),
    );
    expect(tooBig.status).toBe(400);

    const fileId = saved.report.files[0].id;
    const downloaded = await getFile(
      request(`http://localhost/api/clients/${client.id}/files/${fileId}`, 'GET'),
      fileContext(client.id, fileId),
    );
    expect(downloaded.status).toBe(200);
    expect(downloaded.headers.get('content-type')).toBe('application/pdf');
    expect(await downloaded.text()).toBe('lab results');
    expect(
      (
        await getFile(
          request(`http://localhost/api/clients/${client.id}/files/missing`, 'GET'),
          fileContext(client.id, 'missing'),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await getFile(
          request('http://localhost/api/clients/missing/files/missing', 'GET'),
          fileContext('missing', 'missing'),
        )
      ).status,
    ).toBe(404);
  });

  it('stores one progress photo at a time and a meal plan history', async () => {
    const created = await createClient(
      request('http://localhost/api/clients', 'POST', { fullName: 'Asha Mehta' }),
    );
    const { client } = await created.json();
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );

    expect(
      (
        await addPhoto(
          formRequest('http://localhost/api/clients/missing/photos', {
            date: '2026-03-01',
            image: new File([png], 'front.png', { type: 'image/png' }),
          }),
          context('missing'),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await addPhoto(
          formRequest(`http://localhost/api/clients/${client.id}/photos`, { date: '2026-03-01' }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await addPhoto(
          formRequest(`http://localhost/api/clients/${client.id}/photos`, {
            date: '2026-03-01',
            image: new File(['not an image'], 'notes.txt', { type: 'text/plain' }),
          }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await addPhoto(
          formRequest(`http://localhost/api/clients/${client.id}/photos`, {
            date: '2026-03-01',
            image: [
              new File([png], 'one.png', { type: 'image/png' }),
              new File([png], 'two.png', { type: 'image/png' }),
            ],
          }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await addPhoto(
          formRequest(`http://localhost/api/clients/${client.id}/photos`, {
            date: '2026-03-01',
            image: new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'big.png', {
              type: 'image/png',
            }),
          }),
          context(client.id),
        )
      ).status,
    ).toBe(400);

    const photo = await addPhoto(
      formRequest(`http://localhost/api/clients/${client.id}/photos`, {
        date: '2026-03-01',
        note: 'Front view',
        image: new File([png], 'front.png', { type: '' }),
      }),
      context(client.id),
    );
    expect(photo.status).toBe(201);
    const savedPhoto = await photo.json();
    expect(savedPhoto.photo.image.type).toBe('image/png');
    const picture = await getFile(
      request(
        `http://localhost/api/clients/${client.id}/files/${savedPhoto.photo.image.id}`,
        'GET',
      ),
      fileContext(client.id, savedPhoto.photo.image.id),
    );
    expect(picture.headers.get('content-type')).toBe('image/png');
    expect(Buffer.from(await picture.arrayBuffer()).equals(png)).toBe(true);

    expect(
      (
        await addMealPlan(
          request('http://localhost/api/clients/missing/meal-plans', 'POST', {
            title: 'March plan',
            date: '2026-03-01',
            items: [],
          }),
          context('missing'),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await addMealPlan(
          request(`http://localhost/api/clients/${client.id}/meal-plans`, 'POST', {
            title: '',
            date: '',
            items: [],
          }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    const plan = await addMealPlan(
      request(`http://localhost/api/clients/${client.id}/meal-plans`, 'POST', {
        title: 'March plan',
        date: '2026-03-01',
        items: [{ meal: 'Breakfast', foodId: 'IN001', portions: 1 }],
        supplements: [
          {
            supplementId: 'SU003',
            quantity: 1,
            timing: 'With breakfast',
            instructions: 'One tablet daily',
          },
        ],
      }),
      context(client.id),
    );
    expect(plan.status).toBe(201);
    const savedPlan = await plan.json();
    expect(savedPlan.mealPlan.title).toBe('March plan');
    expect(savedPlan.mealPlan.options[0].meals[0].foods[0].foodName).toBe('Besan (chickpea flour)');
    expect(savedPlan.mealPlan.supplements[0].supplementId).toBe('SU003');
    const edited = await patchMealPlan(
      request(
        `http://localhost/api/clients/${client.id}/meal-plans/${savedPlan.mealPlan.id}`,
        'PATCH',
        {
          title: 'March plan revised',
          date: '2026-03-02',
          items: [{ meal: 'Breakfast', foodId: 'IN001', portions: 2 }],
          supplements: [
            {
              supplementId: 'SU004',
              quantity: 1,
              timing: 'With lunch',
              instructions: 'One capsule daily',
            },
          ],
        },
      ),
      { params: Promise.resolve({ id: client.id, planId: savedPlan.mealPlan.id }) },
    );
    expect(edited.status).toBe(200);
    const editedPlan = await edited.json();
    expect(editedPlan.mealPlan.options[0].meals[0].foods[0].calories).toBe(178);
    expect(editedPlan.mealPlan.supplements[0].supplementId).toBe('SU004');
    const pdf = await getMealPlanPdf(
      request(
        `http://localhost/api/clients/${client.id}/meal-plans/${savedPlan.mealPlan.id}/pdf`,
        'GET',
      ),
      { params: Promise.resolve({ id: client.id, planId: savedPlan.mealPlan.id }) },
    );
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toBe('application/pdf');
    expect(pdf.headers.get('content-disposition')).toContain('march-plan-revised.pdf');
    expect(
      Buffer.from(await pdf.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
    expect(
      (
        await getMealPlanPdf(
          request('http://localhost/api/clients/missing/meal-plans/nope/pdf', 'GET'),
          {
            params: Promise.resolve({ id: 'missing', planId: 'nope' }),
          },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await updateClient(
          request(`http://localhost/api/clients/${client.id}`, 'PATCH', { status: 'inactive' }),
          context(client.id),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await updateClient(
          request(`http://localhost/api/clients/${client.id}`, 'PATCH', { status: 'paused' }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await deleteClient(
          request(`http://localhost/api/clients/${client.id}`, 'DELETE'),
          context(client.id),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await getClient(
          request(`http://localhost/api/clients/${client.id}`, 'GET'),
          context(client.id),
        )
      ).status,
    ).toBe(404);
  });
});
