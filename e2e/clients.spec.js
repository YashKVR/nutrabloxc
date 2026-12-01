import fs from 'node:fs';
import { expect, test } from '@playwright/test';

test.beforeAll(() => {
  fs.rmSync('data/e2e-store.json', { force: true });
});

test('nutritionist keeps a client record, progress, and report', async ({ page }) => {
  await page.goto('/');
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
  await page.getByRole('button', { name: 'Add progress' }).click();
  await expect(page.getByText('Progress recorded: 72.5 kg on 2026-01-10.')).toBeVisible();
  await expect(page.getByLabel('Weight (kg)')).toHaveValue('');

  await page.getByLabel('Weight (kg)').fill('70.4');
  await page.getByLabel('Progress date').fill('2026-02-10');
  await expect(page.getByLabel('Weight (kg)')).toHaveValue('70.4');
  await page.getByRole('button', { name: 'Add progress' }).click();
  await expect(page.getByText('Progress recorded: 70.4 kg on 2026-02-10.')).toBeVisible();
  await expect(page.getByText('Down 2.1 kg from the first record.')).toBeVisible();

  await page.getByLabel('Report title').fill('Week 4 review');
  await page.getByLabel('Report date').fill('2026-02-10');
  await page.getByLabel('Summary').fill('Protein target met most days.');
  await page.getByRole('button', { name: 'Add report' }).click();
  await expect(page.getByText('Report added: Week 4 review.')).toBeVisible();
  await expect(page.getByText('Protein target met most days.')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('link', { name: /Asha Mehta/ })).toBeVisible();
  await page.getByLabel('Search clients').fill('peanuts');
  await expect(page.getByRole('link', { name: /Asha Mehta/ })).toBeVisible();
  await page.getByLabel('Search clients').fill('nobody-xyz');
  await expect(page.getByText('No clients match that search.')).toBeVisible();
});
