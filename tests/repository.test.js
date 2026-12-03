import { describe, expect, it } from 'vitest';
import {
  addClientMealPlan,
  addClientPhoto,
  addClientProgress,
  addClientReport,
  createClient,
  getClient,
  listClients,
  removeClient,
  updateClient,
  updateClientMealPlan,
  updateClientStatus,
} from '../lib/repository.js';
import { readDb, writeDb } from '../lib/store.js';
import { useTempDatabase } from './temp-db.js';

const input = {
  fullName: 'Asha Mehta',
  email: 'asha@example.com',
  goal: 'Fat loss',
};

const breakfast = { meal: 'Breakfast', foodId: 'IN001', portions: 1 };

describe('repository', () => {
  useTempDatabase();

  it('creates, lists, and updates a client', async () => {
    expect((await createClient({ fullName: '' })).ok).toBe(false);
    expect(readDb().clients).toHaveLength(0);

    const created = await createClient(input);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const older = await createClient({ fullName: 'Dev Shah' });
    if (!older.ok) return;
    expect(await getClient('missing')).toBeNull();
    expect((await getClient(created.client.id))?.fullName).toBe('Asha Mehta');

    const unchanged = await updateClient(created.client.id, input);
    expect(unchanged.ok && unchanged.changed).toBe(false);
    expect(await updateClient('missing', input)).toEqual({ ok: false, error: 'Client not found.' });
    expect((await updateClient(created.client.id, { fullName: '' })).ok).toBe(false);

    const renamed = await updateClient(created.client.id, { ...input, phone: '555-0100' });
    expect(renamed.ok && renamed.changed).toBe(true);
    expect((await listClients())[0].id).toBe(created.client.id);
    expect((await listClients()).map((client) => client.fullName)).toContain('Dev Shah');
    expect(older.client.fullName).toBe('Dev Shah');
  });

  it('stores progress and reports on the client', async () => {
    const created = await createClient(input);
    if (!created.ok) throw new Error('expected client');
    const id = created.client.id;

    expect(await addClientProgress('missing', { date: '2026-01-01', weightKg: '70' })).toEqual({
      ok: false,
      error: 'Client not found.',
    });
    expect((await addClientProgress(id, { date: '', weightKg: '' })).ok).toBe(false);
    const progress = await addClientProgress(id, {
      date: '2026-01-10',
      weightKg: '72.5',
      notes: 'Start',
    });
    expect(progress.ok).toBe(true);
    expect((await getClient(id))?.progress).toHaveLength(1);

    expect(
      await addClientReport('missing', { title: 'Week 1', date: '2026-01-10', summary: 'Ok' }),
    ).toEqual({
      ok: false,
      error: 'Client not found.',
    });
    expect((await addClientReport(id, { title: '', date: '', summary: '' })).ok).toBe(false);
    const report = await addClientReport(id, {
      title: 'Week 4',
      date: '2026-02-10',
      summary: 'Protein target met',
    });
    expect(report.ok).toBe(true);
    expect((await getClient(id))?.reports[0].title).toBe('Week 4');
    expect((await getClient(id))?.history.map((entry) => entry.type)).toEqual([
      'created',
      'progress',
      'report',
    ]);

    expect(await addClientPhoto('missing', { date: '2026-03-01' }, null)).toEqual({
      ok: false,
      error: 'Client not found.',
    });
    expect((await addClientPhoto(id, { date: '' }, null)).ok).toBe(false);
    const photo = await addClientPhoto(
      id,
      { date: '2026-03-01', note: 'Front' },
      {
        id: 'img-1',
        name: 'front.png',
        type: 'image/png',
        size: 4,
        storedName: 'img-1-front.png',
      },
    );
    expect(photo.ok).toBe(true);
    expect((await getClient(id))?.photos[0].note).toBe('Front');

    expect(
      await addClientMealPlan('missing', {
        title: 'March',
        date: '2026-03-01',
        items: [breakfast],
      }),
    ).toEqual({ ok: false, error: 'Client not found.' });
    expect((await addClientMealPlan(id, { title: '', date: '', items: [] })).ok).toBe(false);
    const plan = await addClientMealPlan(id, {
      title: 'March plan',
      date: '2026-03-01',
      details: 'Oats',
      items: [breakfast],
    });
    expect(plan.ok).toBe(true);
    expect((await getClient(id))?.mealPlans[0].title).toBe('March plan');
    if (!plan.ok) throw new Error('expected plan');
    const revised = await updateClientMealPlan(id, plan.mealPlan.id, {
      title: 'March plan revised',
      date: '2026-03-02',
      items: [breakfast],
    });
    expect(revised.ok).toBe(true);
    expect((await getClient(id))?.mealPlans[0].title).toBe('March plan revised');
    expect(
      await updateClientMealPlan(id, 'missing', {
        title: 'Nope',
        date: '2026-03-02',
        items: [breakfast],
      }),
    ).toEqual({
      ok: false,
      error: 'Meal plan not found.',
    });

    const inactive = await updateClientStatus(id, 'inactive');
    expect(inactive.ok && inactive.changed).toBe(true);
    expect((await getClient(id))?.status).toBe('inactive');
    const activePeer = await createClient({ fullName: 'Active Peer' });
    if (!activePeer.ok) throw new Error('expected peer');
    expect((await listClients()).map((client) => client.fullName)[0]).toBe('Active Peer');

    const removed = await removeClient(id);
    expect(removed.ok).toBe(true);
    expect(await getClient(id)).toBeNull();
    expect((await listClients()).map((client) => client.id)).not.toContain(id);
    expect(readDb().clients.find((client) => client.id === id)?.deletedAt).toBeTruthy();
    expect(await removeClient(id)).toEqual({ ok: false, error: 'Client not found.' });

    const remaining = await createClient({ fullName: 'Legacy Shape' });
    if (!remaining.ok) throw new Error('expected client');
    await addClientReport(remaining.client.id, {
      title: 'Week 1',
      date: '2026-01-10',
      summary: 'Ok',
    });
    const db = readDb();
    const stored = db.clients.find((item) => item.id === remaining.client.id);
    if (!stored) throw new Error('expected stored client');
    delete stored.photos;
    delete stored.mealPlans;
    delete stored.status;
    delete stored.deletedAt;
    stored.reports = stored.reports.map((entry) => ({
      id: entry.id,
      title: entry.title,
      date: entry.date,
      summary: entry.summary,
      createdAt: entry.createdAt,
    }));
    writeDb(db);
    expect((await getClient(remaining.client.id))?.photos).toEqual([]);
    expect((await getClient(remaining.client.id))?.mealPlans).toEqual([]);
    expect((await getClient(remaining.client.id))?.status).toBe('active');
    expect((await getClient(remaining.client.id))?.reports[0].files).toEqual([]);
  });
});
