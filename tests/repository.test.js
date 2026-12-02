import { describe, expect, it } from 'vitest';
import {
  addClientMealPlan,
  addClientPhoto,
  addClientProgress,
  addClientReport,
  createClient,
  getClient,
  listClients,
  updateClient,
} from '../lib/repository.js';
import { readDb, writeDb } from '../lib/store.js';
import { useTempDatabase } from './temp-db.js';

const input = {
  fullName: 'Asha Mehta',
  email: 'asha@example.com',
  goal: 'Fat loss',
};

describe('repository', () => {
  useTempDatabase();

  it('creates, lists, and updates a client', () => {
    expect(createClient({ fullName: '' }).ok).toBe(false);
    expect(readDb().clients).toHaveLength(0);

    const created = createClient(input);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const older = createClient({ fullName: 'Dev Shah' });
    if (!older.ok) return;
    expect(getClient('missing')).toBeNull();
    expect(getClient(created.client.id)?.fullName).toBe('Asha Mehta');

    const unchanged = updateClient(created.client.id, input);
    expect(unchanged.ok && unchanged.changed).toBe(false);
    expect(updateClient('missing', input)).toEqual({ ok: false, error: 'Client not found.' });
    expect(updateClient(created.client.id, { fullName: '' }).ok).toBe(false);

    const renamed = updateClient(created.client.id, { ...input, phone: '555-0100' });
    expect(renamed.ok && renamed.changed).toBe(true);
    expect(listClients()[0].id).toBe(created.client.id);
    expect(listClients().map((client) => client.fullName)).toContain('Dev Shah');
    expect(older.client.fullName).toBe('Dev Shah');
  });

  it('stores progress and reports on the client', () => {
    const created = createClient(input);
    if (!created.ok) throw new Error('expected client');
    const id = created.client.id;

    expect(addClientProgress('missing', { date: '2026-01-01', weightKg: '70' })).toEqual({
      ok: false,
      error: 'Client not found.',
    });
    expect(addClientProgress(id, { date: '', weightKg: '' }).ok).toBe(false);
    const progress = addClientProgress(id, {
      date: '2026-01-10',
      weightKg: '72.5',
      notes: 'Start',
    });
    expect(progress.ok).toBe(true);
    expect(getClient(id)?.progress).toHaveLength(1);

    expect(
      addClientReport('missing', { title: 'Week 1', date: '2026-01-10', summary: 'Ok' }),
    ).toEqual({
      ok: false,
      error: 'Client not found.',
    });
    expect(addClientReport(id, { title: '', date: '', summary: '' }).ok).toBe(false);
    const report = addClientReport(id, {
      title: 'Week 4',
      date: '2026-02-10',
      summary: 'Protein target met',
    });
    expect(report.ok).toBe(true);
    expect(getClient(id)?.reports[0].title).toBe('Week 4');
    expect(getClient(id)?.history.map((entry) => entry.type)).toEqual([
      'created',
      'progress',
      'report',
    ]);

    expect(addClientPhoto('missing', { date: '2026-03-01' }, null)).toEqual({
      ok: false,
      error: 'Client not found.',
    });
    expect(addClientPhoto(id, { date: '' }, null).ok).toBe(false);
    const photo = addClientPhoto(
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
    expect(getClient(id)?.photos[0].note).toBe('Front');

    expect(
      addClientMealPlan('missing', { title: 'March', date: '2026-03-01', details: 'Oats' }),
    ).toEqual({ ok: false, error: 'Client not found.' });
    expect(addClientMealPlan(id, { title: '', date: '', details: '' }).ok).toBe(false);
    const plan = addClientMealPlan(id, {
      title: 'March plan',
      date: '2026-03-01',
      details: 'Oats',
    });
    expect(plan.ok).toBe(true);
    expect(getClient(id)?.mealPlans[0].title).toBe('March plan');

    const db = readDb();
    const stored = db.clients.find((item) => item.id === id);
    if (!stored) throw new Error('expected stored client');
    delete stored.photos;
    delete stored.mealPlans;
    stored.reports = stored.reports.map((report) => ({
      id: report.id,
      title: report.title,
      date: report.date,
      summary: report.summary,
      createdAt: report.createdAt,
    }));
    writeDb(db);
    expect(getClient(id)?.photos).toEqual([]);
    expect(getClient(id)?.mealPlans).toEqual([]);
    expect(getClient(id)?.reports[0].files).toEqual([]);
  });
});
