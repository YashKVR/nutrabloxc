import { describe, expect, it } from 'vitest';
import { GET as listClients, POST as createClient } from '../app/api/clients/route.js';
import { GET as getClient, PATCH as updateClient } from '../app/api/clients/[id]/route.js';
import { POST as addProgress } from '../app/api/clients/[id]/progress/route.js';
import { POST as addReport } from '../app/api/clients/[id]/reports/route.js';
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
          request('http://localhost/api/clients/missing/reports', 'POST', {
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
          request(`http://localhost/api/clients/${client.id}/reports`, 'POST', {
            title: '',
            date: '',
            summary: '',
          }),
          context(client.id),
        )
      ).status,
    ).toBe(400);
    const report = await addReport(
      request(`http://localhost/api/clients/${client.id}/reports`, 'POST', {
        title: 'Week 4',
        date: '2026-02-10',
        summary: 'Protein target met',
      }),
      context(client.id),
    );
    expect(report.status).toBe(201);
    expect((await report.json()).report.title).toBe('Week 4');
  });
});
