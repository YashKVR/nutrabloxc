import fs from 'node:fs';
import { expect, test } from '@playwright/test';

test.beforeAll(() => {
  fs.rmSync('data/e2e-store.json', { force: true });
  fs.rmSync('data/e2e-files', { recursive: true, force: true });
});

test('nutritionist keeps a client record, progress, and report', async ({ page }) => {
  expect((await page.request.get('/api/clients')).status()).toBe(401);

  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Password').fill('nope');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('Wrong password.')).toBeVisible();

  await page.getByLabel('Password').fill('e2e-secret');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: 'Clients' })).toBeVisible();
  await expect(
    page.getByText('No clients yet. Create the first record to start a history.'),
  ).toBeVisible();

  await page.getByRole('link', { name: 'New client' }).click();
  await page.getByRole('button', { name: 'Save client' }).click();
  await expect(page.getByText('Name is required.')).toBeVisible();

  await page.getByLabel('Name').fill('Asha Mehta');
  await page.getByLabel('Email').fill('asha@example.com');
  await page.getByLabel('Height (cm)').fill('164');
  await page.getByLabel('Goal').fill('Fat loss, keep strength');
  await page.getByLabel('Allergies').fill('Peanuts');
  await page.getByRole('button', { name: 'Save client' }).click();

  await expect(page.getByRole('heading', { name: 'Asha Mehta' })).toBeVisible();
  await expect(page.getByText('Fat loss, keep strength')).toBeVisible();
  await expect(page.getByText('Client record created.')).toBeVisible();

  await page.getByLabel('Phone').fill('555-0100');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Updated phone.')).toBeVisible();
  await expect(page.getByRole('link', { name: '555-0100' })).toBeVisible();

  await page.getByLabel('Weight (kg)').fill('72.5');
  await page.getByLabel('Progress date').fill('2026-01-10');
  await page.getByLabel('Progress notes').fill('Starting point');
  await page.getByRole('button', { name: 'Add progress', exact: true }).click();
  await expect(page.getByText('Progress recorded: 72.5 kg on 2026-01-10.')).toBeVisible();
  await expect(page.getByLabel('Weight (kg)')).toHaveValue('');

  await page.getByLabel('Weight (kg)').fill('70.4');
  await page.getByLabel('Progress date').fill('2026-02-10');
  await expect(page.getByLabel('Weight (kg)')).toHaveValue('70.4');
  await page.getByRole('button', { name: 'Add progress', exact: true }).click();
  await expect(page.getByText('Progress recorded: 70.4 kg on 2026-02-10.')).toBeVisible();
  await expect(page.getByText('Down 2.1 kg from the first record.')).toBeVisible();

  const labs = test.info().outputPath('labs.txt');
  const notes = test.info().outputPath('notes.txt');
  const photo = test.info().outputPath('progress.png');
  fs.writeFileSync(labs, 'lab results');
  fs.writeFileSync(notes, 'session notes');
  fs.writeFileSync(
    photo,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  );

  await page.getByLabel('Report title').fill('Week 4 review');
  await page.getByLabel('Report date').fill('2026-02-10');
  await page.getByLabel('Summary').fill('Protein target met most days.');
  await expect(page.getByLabel('Report title')).toHaveValue('Week 4 review');
  await page.getByLabel('Files').setInputFiles([labs, notes]);
  await page.getByRole('button', { name: 'Add report' }).click();
  await expect(page.getByText('Report added: Week 4 review with 2 files.')).toBeVisible();
  await expect(page.getByText('Protein target met most days.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'labs.txt' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'notes.txt' })).toBeVisible();

  await page.getByLabel('Photo date').fill('2026-03-01');
  await page.getByLabel('Progress photo').setInputFiles(photo);
  await page.getByLabel('Photo note').fill('Front view');
  await page.getByRole('button', { name: 'Add progress photo' }).click();
  await expect(page.getByText('Progress photo added for 2026-03-01.')).toBeVisible();
  await expect(page.getByAltText('Progress photo from 1 Mar 2026')).toBeVisible();

  await page.getByLabel('Photo date').fill('2026-04-01');
  await page.getByLabel('Progress photo').setInputFiles(photo);
  await page.getByRole('button', { name: 'Add progress photo' }).click();
  await expect(page.getByText('Progress photo added for 2026-04-01.')).toBeVisible();
  await expect(page.getByAltText('Progress photo from 1 Mar 2026')).toBeVisible();

  await page.getByLabel('Meal plan title').fill('March plan');
  await page.getByLabel('Meal plan date').fill('2026-03-01');
  await page.getByRole('button', { name: 'Show option 1 meal 1' }).click();
  await page.getByLabel('Breakfast food 1').selectOption('IN001');
  await expect(page.getByText(/Besan \(chickpea flour\) · 1 × 0\.25 cup · 89 kcal/)).toBeVisible();
  await page.getByRole('button', { name: 'Add option' }).click();
  await page.getByRole('button', { name: 'Show option 2 meal 1' }).click();
  await page.getByLabel('Breakfast food 1').nth(1).selectOption('IN012');
  await page.getByRole('button', { name: 'Save diet' }).click();
  await expect(page.getByText('Meal plan added: March plan.')).toBeVisible();
  await expect(page.getByText('Besan (chickpea flour) · 1 × 0.25 cup · 89 kcal')).toBeVisible();
  await expect(
    page.getByText(/Moong dal tadka \(yellow\) · 1 × 1 katori · 137\.6 kcal/),
  ).toBeVisible();
  await expect(page.getByText('Option 2')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('march-plan.pdf');

  await page.getByLabel('Meal plan title').fill('April plan');
  await page.getByLabel('Meal plan date').fill('2026-04-01');
  await page.getByLabel('Option 1 meal 2 name').fill('Lunch plate');
  await page.getByRole('button', { name: 'Show option 1 meal 2' }).click();
  await page.getByLabel('Lunch plate food 1').selectOption('IN012');
  await page.getByLabel('Lunch plate quantity 1').fill('2');
  await expect(
    page.getByText(/Moong dal tadka \(yellow\) · 2 × 1 katori · 275\.2 kcal/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Save diet' }).click();
  await expect(page.getByText('Meal plan added: April plan.')).toBeVisible();
  await expect(page.getByText('March plan', { exact: true })).toBeVisible();
  await expect(page.getByText('Lunch plate')).toBeVisible();

  await page.getByRole('button', { name: 'Edit' }).first().click();
  const editPlan = page.getByRole('heading', { name: 'Edit meal plan' }).locator('..');
  await editPlan.getByLabel('Meal plan title').fill('April plan revised');
  await editPlan.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Meal plan updated: April plan revised.')).toBeVisible();
  await expect(page.getByText('April plan revised', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Mark inactive' }).click();
  await expect(page.getByText('Client marked inactive.')).toBeVisible();
  await expect(page.getByText('Inactive').first()).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('link', { name: /Asha Mehta/ })).toBeVisible();
  await page.getByLabel('Search clients').fill('555-0100');
  await expect(page.getByRole('link', { name: /Asha Mehta/ })).toBeVisible();
  await page.getByLabel('Search clients').fill('nobody-xyz');
  await expect(page.getByText('No clients match that search.')).toBeVisible();

  await page.getByLabel('Search clients').fill('Asha');
  await page.getByRole('link', { name: /Asha Mehta/ }).click();
  await page.getByRole('button', { name: 'Remove client' }).click();
  await expect(page.getByRole('heading', { name: 'Clients' })).toBeVisible();
  await expect(
    page.getByText('No clients yet. Create the first record to start a history.'),
  ).toBeVisible();
});
