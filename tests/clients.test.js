import { describe, expect, it } from 'vitest';
import { loadFoods } from '../lib/foods.js';
import { loadSupplements } from '../lib/supplements.js';
import {
  addMealPlan,
  addProgress,
  addProgressPhoto,
  addReport,
  applyClientUpdate,
  buildClient,
  buildWeightChart,
  findClientFile,
  latestWeight,
  normalizeClient,
  presentClient,
  searchClients,
  setClientStatus,
  softDeleteClient,
  sortClients,
  sortProgress,
  sortReports,
  summarizeClients,
  updateMealPlan,
  weightChange,
  weightChangeSummary,
} from '../lib/clients.js';

const now = '2026-03-01T10:00:00.000Z';

function client(overrides = {}) {
  const result = buildClient(
    {
      fullName: 'Asha Mehta',
      email: 'asha@example.com',
      phone: '555-0100',
      dateOfBirth: '1990-04-12',
      heightCm: '164',
      goal: 'Fat loss',
      dietaryPreferences: 'Vegetarian',
      allergies: 'Peanuts',
      notes: 'Morning training',
    },
    { id: 'client-1', now },
  );
  if (!result.ok) throw new Error('fixture client should be valid');
  return { ...result.client, ...overrides };
}

describe('client records', () => {
  it('requires a name and rejects a bad email, date, or height', () => {
    expect(normalizeClient({ fullName: '   ' }).errors.fullName).toBe('Name is required.');
    expect(normalizeClient({ fullName: 'Asha', email: 'asha@' }).errors.email).toBe(
      'Enter a valid email address.',
    );
    expect(normalizeClient({ fullName: 'Asha', email: '' }).errors.email).toBeUndefined();
    expect(
      normalizeClient({ fullName: 'Asha', dateOfBirth: '2026-02-31' }).errors.dateOfBirth,
    ).toBe('Date of birth must be a real date.');
    expect(
      normalizeClient({ fullName: 'Asha', dateOfBirth: 'not-a-date' }).errors.dateOfBirth,
    ).toBe('Date of birth must be a real date.');
    expect(normalizeClient({ fullName: 'Asha', heightCm: '0' }).errors.heightCm).toMatch(
      /centimetres/,
    );
    expect(normalizeClient({ fullName: 'Asha', heightCm: '301' }).errors.heightCm).toMatch(
      /centimetres/,
    );
    expect(normalizeClient({ fullName: 'Asha', heightCm: 'abc' }).errors.heightCm).toMatch(
      /centimetres/,
    );
  });

  it('stores a trimmed client and a created history entry', () => {
    const result = buildClient(
      { fullName: '  Asha Mehta  ', email: ' asha@example.com ', heightCm: '164.24' },
      { id: 'client-1', now },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.client.fullName).toBe('Asha Mehta');
    expect(result.client.email).toBe('asha@example.com');
    expect(result.client.heightCm).toBe(164.2);
    expect(result.client.history[0].message).toBe('Client record created.');
    expect(buildClient({ fullName: '' }, { id: 'x', now }).ok).toBe(false);
  });

  it('records only the fields that changed', () => {
    const original = client();
    const same = applyClientUpdate(
      original,
      {
        fullName: 'Asha Mehta',
        email: 'asha@example.com',
        phone: '555-0100',
        dateOfBirth: '1990-04-12',
        heightCm: '164',
        goal: 'Fat loss',
        dietaryPreferences: 'Vegetarian',
        allergies: 'Peanuts',
        notes: 'Morning training',
      },
      { now: '2026-03-02T10:00:00.000Z', historyId: 'h1' },
    );
    expect(same.ok && same.changed).toBe(false);

    const renamed = applyClientUpdate(
      original,
      { ...original, fullName: 'Asha Shah', heightCm: '' },
      { now: '2026-03-02T10:00:00.000Z', historyId: 'h2' },
    );
    expect(renamed.ok && renamed.changed).toBe(true);
    if (renamed.ok && renamed.changed) {
      expect(renamed.client.fullName).toBe('Asha Shah');
      expect(renamed.client.heightCm).toBeNull();
      expect(renamed.client.history.at(-1)?.message).toBe('Updated name, height.');
    }

    expect(applyClientUpdate(original, { fullName: '' }, { now, historyId: 'h3' }).ok).toBe(false);
  });

  it('adds progress in date order and reports newest first', () => {
    const original = client();
    expect(
      addProgress(original, { date: '', weightKg: '' }, { id: 'p', historyId: 'h', now }).ok,
    ).toBe(false);
    expect(
      addProgress(
        original,
        { date: '2026-02-31', weightKg: '-1' },
        { id: 'p', historyId: 'h', now },
      ).ok,
    ).toBe(false);

    const first = addProgress(
      original,
      { date: '2026-02-01', weightKg: '72.5', notes: ' Start ' },
      { id: 'p1', historyId: 'h1', now: '2026-02-01T00:00:00.000Z' },
    );
    if (!first.ok) throw new Error('expected progress');
    const second = addProgress(
      first.client,
      { date: '2026-01-01', weightKg: '74', notes: '' },
      { id: 'p2', historyId: 'h2', now: '2026-01-15T00:00:00.000Z' },
    );
    if (!second.ok) throw new Error('expected progress');
    expect(second.client.progress.map((entry) => entry.id)).toEqual(['p2', 'p1']);
    expect(second.client.progress[1].notes).toBe('Start');
    expect(latestWeight(second.client)?.weightKg).toBe(72.5);
    expect(latestWeight(original)).toBeNull();
    expect(second.client.history.at(-1)?.message).toBe('Progress recorded: 74 kg on 2026-01-01.');

    const sameDay = sortProgress([
      {
        id: 'b',
        date: '2026-01-01',
        weightKg: 70,
        notes: '',
        createdAt: '2026-01-02T00:00:00.000Z',
      },
      {
        id: 'a',
        date: '2026-01-01',
        weightKg: 71,
        notes: '',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(sameDay.map((entry) => entry.id)).toEqual(['a', 'b']);

    expect(
      addReport(original, { title: '', date: '', summary: '' }, { id: 'r', historyId: 'h', now })
        .ok,
    ).toBe(false);
    const badReport = addReport(
      original,
      { title: 'Week 1', date: 'bad', summary: '' },
      { id: 'r', historyId: 'h', now },
    );
    expect(badReport.ok).toBe(false);

    const older = addReport(
      original,
      { title: 'Week 1', date: '2026-01-01', summary: 'Settling in' },
      { id: 'r1', historyId: 'h1', now: '2026-01-01T00:00:00.000Z' },
    );
    if (!older.ok) throw new Error('expected report');
    const newer = addReport(
      older.client,
      { title: 'Week 4', date: '2026-02-01', summary: 'Protein target met' },
      { id: 'r2', historyId: 'h2', now: '2026-02-01T00:00:00.000Z' },
    );
    if (!newer.ok) throw new Error('expected report');
    expect(newer.client.reports.map((report) => report.id)).toEqual(['r2', 'r1']);
    expect(newer.client.history.at(-1)?.message).toBe('Report added: Week 4.');

    expect(
      sortReports([
        {
          id: 'early',
          title: 'A',
          date: '2026-02-01',
          summary: '',
          files: [],
          createdAt: '2026-02-01T00:00:00.000Z',
        },
        {
          id: 'late',
          title: 'B',
          date: '2026-02-01',
          summary: '',
          files: [],
          createdAt: '2026-02-02T00:00:00.000Z',
        },
      ]).map((report) => report.id),
    ).toEqual(['late', 'early']);
  });

  it('summarises weight change and search', () => {
    expect(weightChange([])).toBeNull();
    expect(weightChangeSummary([])).toBeNull();
    const steady = [
      {
        id: 'a',
        date: '2026-01-01',
        weightKg: 70,
        notes: '',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    expect(weightChange(steady)).toBeNull();
    const flat = [
      ...steady,
      {
        id: 'b',
        date: '2026-02-01',
        weightKg: 70,
        notes: '',
        createdAt: '2026-02-01T00:00:00.000Z',
      },
    ];
    expect(weightChangeSummary(flat)).toBe('No change from the first record.');
    expect(
      weightChangeSummary([
        ...flat.slice(0, 1),
        {
          id: 'c',
          date: '2026-02-01',
          weightKg: 72.4,
          notes: '',
          createdAt: '2026-02-01T00:00:00.000Z',
        },
      ]),
    ).toBe('Up 2.4 kg from the first record.');
    expect(
      weightChangeSummary([
        {
          id: 'a',
          date: '2026-01-01',
          weightKg: 72.5,
          notes: '',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'b',
          date: '2026-02-01',
          weightKg: 70.4,
          notes: '',
          createdAt: '2026-02-01T00:00:00.000Z',
        },
      ]),
    ).toBe('Down 2.1 kg from the first record.');

    const people = [
      client(),
      client({ id: 'client-2', fullName: 'Dev Shah', phone: '555-0199', allergies: '', goal: '' }),
    ];
    expect(summarizeClients(people)).toEqual({ clientCount: 2, progressCount: 0, reportCount: 0 });
    expect(searchClients(people, '  ')).toHaveLength(2);
    expect(searchClients(people, 'asha')).toHaveLength(1);
    expect(searchClients(people, '555-0100')).toHaveLength(1);
    expect(searchClients(people, '5550100')).toHaveLength(1);
    expect(searchClients(people, 'PEANUTS')).toHaveLength(0);
    expect(searchClients(people, 'nobody')).toHaveLength(0);
    const ordered = sortClients([
      client({ id: 'inactive-1', status: 'inactive', updatedAt: '2026-03-02T00:00:00.000Z' }),
      client({ id: 'active-old', status: 'active', updatedAt: '2026-03-01T00:00:00.000Z' }),
      client({ id: 'active-new', status: 'active', updatedAt: '2026-03-03T00:00:00.000Z' }),
    ]);
    expect(ordered.map((item) => item.id)).toEqual(['active-new', 'active-old', 'inactive-1']);
  });

  it('builds an empty, single-point, and flat weight chart', () => {
    expect(buildWeightChart([]).points).toEqual([]);
    const single = buildWeightChart([
      {
        id: 'a',
        date: '2026-01-01',
        weightKg: 70,
        notes: '',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(single.points[0].x).toBe(320);
    const flat = buildWeightChart(
      [
        {
          id: 'a',
          date: '2026-01-01',
          weightKg: 70,
          notes: '',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'b',
          date: '2026-02-01',
          weightKg: 70,
          notes: '',
          createdAt: '2026-02-01T00:00:00.000Z',
        },
      ],
      { width: 100, height: 40 },
    );
    expect(flat.points[0].y).toBe(flat.points[1].y);
    expect(flat.line).toContain(',');
  });

  it('keeps report files, progress photos, and meal plans', () => {
    const original = client();
    const image = {
      id: 'img-1',
      name: 'front.png',
      type: 'image/png',
      size: 4,
      storedName: 'img-1-front.png',
    };
    const withFiles = addReport(
      original,
      { title: 'Labs', date: '2026-02-01', summary: 'In range' },
      {
        id: 'r1',
        historyId: 'h1',
        now,
        files: [
          image,
          { id: 'pdf-1', name: 'labs.pdf', type: 'application/pdf', size: 8, storedName: 'pdf' },
        ],
      },
    );
    if (!withFiles.ok) throw new Error('expected report');
    expect(withFiles.client.history.at(-1)?.message).toBe('Report added: Labs with 2 files.');

    const oneFile = addReport(
      original,
      { title: 'Labs', date: '2026-02-01', summary: 'In range' },
      { id: 'r1', historyId: 'h1', now, files: [image] },
    );
    if (!oneFile.ok) throw new Error('expected report');
    expect(oneFile.client.history.at(-1)?.message).toBe('Report added: Labs with 1 file.');
    expect(findClientFile(oneFile.client, 'img-1')?.name).toBe('front.png');
    expect(findClientFile(oneFile.client, 'missing')).toBeNull();

    expect(
      addProgressPhoto(original, { date: '' }, { id: 'ph', historyId: 'h', now, image: null }).ok,
    ).toBe(false);
    expect(
      addProgressPhoto(
        original,
        { date: '2026-03-01' },
        { id: 'ph', historyId: 'h', now, image: { ...image, type: 'text/plain' } },
      ).ok,
    ).toBe(false);

    const bare = client();
    delete bare.photos;
    const firstPhoto = addProgressPhoto(
      bare,
      { date: '2026-03-01', note: ' Front ' },
      { id: 'ph1', historyId: 'h1', now: '2026-03-01T00:00:00.000Z', image },
    );
    if (!firstPhoto.ok) throw new Error('expected photo');
    const secondPhoto = addProgressPhoto(
      firstPhoto.client,
      { date: '2026-04-01', note: '' },
      {
        id: 'ph2',
        historyId: 'h2',
        now: '2026-04-01T00:00:00.000Z',
        image: { ...image, id: 'img-2' },
      },
    );
    if (!secondPhoto.ok) throw new Error('expected photo');
    expect(secondPhoto.client.photos.map((photo) => photo.id)).toEqual(['ph2', 'ph1']);
    expect(secondPhoto.client.photos[1].note).toBe('Front');
    expect(secondPhoto.client.history.at(-1)?.message).toBe('Progress photo added for 2026-04-01.');
    expect(findClientFile(secondPhoto.client, 'img-2')?.id).toBe('img-2');

    expect(
      addMealPlan(original, { title: '', date: '', items: [] }, { id: 'm', historyId: 'h', now })
        .ok,
    ).toBe(false);
    const noPlans = client();
    delete noPlans.mealPlans;
    const foods = loadFoods();
    const supplements = loadSupplements();
    const olderPlan = addMealPlan(
      noPlans,
      {
        title: 'March plan',
        date: '2026-03-01',
        details: ' Oats ',
        items: [{ meal: 'Breakfast', foodId: 'IN001', portions: 1 }],
        supplements: [
          {
            supplementId: 'SU003',
            quantity: 1,
            timing: ' With breakfast ',
            instructions: ' One tablet daily ',
          },
        ],
        activity: {
          level: 'medium',
          athlete: true,
          sportName: ' Running ',
          trainingSessionsWeekly: 4,
          workoutSessionsWeekly: 2,
          trainingPhase: 'pre-season',
          notes: ' Track mornings ',
        },
      },
      { id: 'm1', historyId: 'h1', now: '2026-03-01T00:00:00.000Z' },
      foods,
      supplements,
    );
    if (!olderPlan.ok) throw new Error('expected meal plan');
    const newerPlan = addMealPlan(
      olderPlan.client,
      {
        title: 'April plan',
        date: '2026-04-01',
        details: 'Dal',
        items: [{ meal: 'Lunch', foodId: 'IN001', portions: 2 }],
      },
      { id: 'm2', historyId: 'h2', now: '2026-04-01T00:00:00.000Z' },
      foods,
    );
    if (!newerPlan.ok) throw new Error('expected meal plan');
    expect(newerPlan.client.mealPlans.map((plan) => plan.id)).toEqual(['m2', 'm1']);
    expect(newerPlan.client.mealPlans[1].details).toBe('Oats');
    expect(newerPlan.client.mealPlans[1].supplements[0]).toMatchObject({
      supplementId: 'SU003',
      supplementName: 'Vitamin D3 400 IU tablet / capsule (daily)',
      quantity: 1,
      timing: 'With breakfast',
      instructions: 'One tablet daily',
    });
    expect(newerPlan.client.mealPlans[1].activity).toMatchObject({
      level: 'medium',
      athlete: true,
      sportName: 'Running',
      trainingSessionsWeekly: 4,
      workoutSessionsWeekly: 2,
      trainingPhase: 'pre-season',
      notes: 'Track mornings',
    });
    expect(newerPlan.client.mealPlans[1].options[0].name).toBe('Option 1');
    expect(newerPlan.client.mealPlans[1].options[0].meals[0].name).toBe('Breakfast');
    expect(newerPlan.client.mealPlans[1].options[0].meals[0].foods[0].calories).toBe(89);
    expect(newerPlan.client.mealPlans[0].options[0].meals[0].foods[0].calories).toBe(178);
    expect(newerPlan.client.history.at(-1)?.message).toBe('Meal plan added: April plan.');
    expect(
      addMealPlan(
        newerPlan.client,
        {
          title: 'Choices',
          date: '2026-05-01',
          options: [
            {
              name: ' Option 1 ',
              meals: [
                { name: ' Breakfast ', foods: [{ foodId: 'IN001', portions: 1 }] },
                { name: 'Empty', foods: [{ foodId: '', portions: 1 }] },
              ],
            },
            {
              name: '',
              meals: [{ name: 'Dinner', foods: [{ foodId: 'IN012', portions: 2 }] }],
            },
          ],
        },
        { id: 'm3', historyId: 'h3', now: '2026-05-01T00:00:00.000Z' },
        foods,
      ).ok,
    ).toBe(true);
    const choices = addMealPlan(
      newerPlan.client,
      {
        title: 'Choices',
        date: '2026-05-01',
        options: [
          {
            name: ' Home ',
            meals: [{ name: ' Breakfast ', foods: [{ foodId: 'IN001', portions: 1 }] }],
          },
          { name: '', meals: [{ name: 'Dinner', foods: [{ foodId: 'IN012', portions: 2 }] }] },
        ],
      },
      { id: 'm3', historyId: 'h3', now: '2026-05-01T00:00:00.000Z' },
      foods,
    );
    if (!choices.ok) throw new Error('expected choices');
    expect(choices.mealPlan.options.map((option) => option.name)).toEqual(['Home', 'Option 2']);
    expect(choices.mealPlan.options[1].meals[0].foods[0].calories).toBe(275.2);
    expect(
      addMealPlan(
        newerPlan.client,
        {
          title: 'Bad',
          date: '2026-05-01',
          options: [
            { name: 'Option 1', meals: [{ name: '', foods: [{ foodId: 'IN001', portions: 1 }] }] },
          ],
        },
        { id: 'm4', historyId: 'h4', now },
        foods,
      ).ok,
    ).toBe(false);
    const legacyPlan = presentClient({
      ...client(),
      mealPlans: [
        {
          id: 'old-plan',
          title: 'Old plan',
          date: '2026-01-01',
          details: '',
          createdAt: now,
          items: [
            {
              meal: 'Dinner',
              foodId: 'IN001',
              foodName: 'Besan (chickpea flour)',
              portions: 1,
              calories: 89,
              protein: 5.2,
              carbs: 13.3,
              fats: 1.5,
              fibre: 2.5,
            },
          ],
        },
      ],
    });
    expect(legacyPlan.mealPlans[0].options[0].meals[0].name).toBe('Dinner');
    expect(legacyPlan.mealPlans[0].options[0].meals[0].foods[0].foodName).toBe(
      'Besan (chickpea flour)',
    );
    expect(legacyPlan.mealPlans[0].supplements).toEqual([]);
    expect(legacyPlan.mealPlans[0].activity.athlete).toBe(false);
    expect(
      addMealPlan(
        newerPlan.client,
        {
          title: 'Bad supplement',
          date: '2026-05-01',
          options: [
            {
              name: 'Option 1',
              meals: [{ name: 'Breakfast', foods: [{ foodId: 'IN001', portions: 1 }] }],
            },
          ],
          supplements: [{ supplementId: 'SU003', quantity: 0 }],
        },
        { id: 'm-bad-s', historyId: 'h-bad-s', now },
        foods,
        supplements,
      ).ok,
    ).toBe(false);
    expect(
      addMealPlan(
        newerPlan.client,
        {
          title: 'Bad athlete',
          date: '2026-05-01',
          options: [
            {
              name: 'Option 1',
              meals: [{ name: 'Breakfast', foods: [{ foodId: 'IN001', portions: 1 }] }],
            },
          ],
          activity: { level: 'high', athlete: true, sportName: '' },
        },
        { id: 'm-bad-a', historyId: 'h-bad-a', now },
        foods,
        supplements,
      ).ok,
    ).toBe(false);

    const edited = updateMealPlan(
      choices.client,
      choices.mealPlan.id,
      {
        title: 'Choices revised',
        date: '2026-05-02',
        options: [
          {
            name: 'Home',
            meals: [{ name: 'Breakfast', foods: [{ foodId: 'IN001', portions: 2 }] }],
          },
        ],
      },
      { historyId: 'h-edit', now: '2026-05-02T00:00:00.000Z' },
      foods,
    );
    if (!edited.ok) throw new Error('expected edit');
    expect(edited.mealPlan.title).toBe('Choices revised');
    expect(edited.mealPlan.options[0].meals[0].foods[0].calories).toBe(178);
    expect(edited.client.history.at(-1)?.message).toBe('Meal plan updated: Choices revised.');
    expect(
      updateMealPlan(
        choices.client,
        'missing',
        { title: 'Nope', date: '2026-05-02', options: [] },
        { historyId: 'h-miss', now },
        foods,
      ),
    ).toEqual({ ok: false, error: 'Meal plan not found.' });

    const inactive = setClientStatus(client(), 'inactive', { historyId: 's1', now });
    expect(inactive.ok && inactive.changed).toBe(true);
    if (!inactive.ok) throw new Error('expected status');
    expect(inactive.client.status).toBe('inactive');
    const sameStatus = setClientStatus(inactive.client, 'inactive', { historyId: 's2', now });
    expect(sameStatus.ok && sameStatus.changed).toBe(false);
    expect(
      setClientStatus(client(), /** @type {any} */ ('paused'), { historyId: 's3', now }),
    ).toEqual({
      ok: false,
      error: 'Status must be active or inactive.',
    });
    const removed = softDeleteClient(inactive.client, { historyId: 'r1', now });
    expect(removed.ok).toBe(true);
    if (!removed.ok) throw new Error('expected remove');
    expect(removed.client.deletedAt).toBe(now);
    expect(softDeleteClient(removed.client, { historyId: 'r2', now })).toEqual({
      ok: false,
      error: 'Client already removed.',
    });
    expect(presentClient({ ...client(), status: undefined, deletedAt: undefined }).status).toBe(
      'active',
    );

    const legacy = presentClient(
      /** @type {import('../lib/clients.js').Client} */ ({
        ...client(),
        photos: undefined,
        mealPlans: undefined,
        reports: [
          {
            id: 'old',
            title: 'Old',
            date: '2026-01-01',
            summary: 'Kept',
            createdAt: now,
          },
        ],
      }),
    );
    expect(legacy.photos).toEqual([]);
    expect(legacy.mealPlans).toEqual([]);
    expect(legacy.reports[0].files).toEqual([]);
  });
});
