// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as googleCallback } from '../app/api/google/callback/route.js';
import { GET as googleStart } from '../app/api/google/start/route.js';
import { foodsFromCsv, mealTotals, scaleFood, supplementsFromCsv } from '../lib/food-math.js';
import { getFood, loadFoods } from '../lib/foods.js';
import { getSupplement, loadSupplements } from '../lib/supplements.js';
import {
  accessToken,
  clientsFromRows,
  downloadDriveFile,
  exchangeAuthCode,
  readSheetDatabase,
  resetGoogleSession,
  uploadDriveFile,
  writeSheetDatabase,
} from '../lib/google-api.js';
import {
  googleAuthUrl,
  googleConnected,
  loadRefreshToken,
  saveRefreshToken,
  usesGoogle,
  writeEnvAssignment,
} from '../lib/google-config.js';
import { StorageError } from '../lib/storage-error.js';
import { withStorage } from '../lib/api-error.js';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('food list and google storage', () => {
  const previous = { ...process.env };
  afterEach(() => {
    process.env = { ...previous };
    resetGoogleSession();
    vi.unstubAllGlobals();
  });

  it('reads foods from the csv and scales a portion', () => {
    const foods = foodsFromCsv(
      'Food ID,Food Name,Hindi/Local Name,Category,Diet Type,Vegan,Portion Size,Unit,Portion Weight (g),Weight Basis,Calories (kcal),Protein (g),Carbs (g),Fats (g),Fibre (g)\nIN9,"Dal, home",Dal,Dal & Legumes,Veg,Yes,1,katori,150,Home,10,2,3,1,0.5\n',
    );
    expect(foods[0].name).toBe('Dal, home');
    expect(scaleFood(foods[0], 2).calories).toBe(20);
    expect(
      mealTotals([
        { ...scaleFood(foods[0], 1), meal: 'Lunch', foodId: 'IN9', foodName: foods[0].name },
      ]).protein,
    ).toBe(2);
    expect(loadFoods().find((food) => food.id === 'IN001')?.name).toBe('Besan (chickpea flour)');
    expect(getFood('missing')).toBeNull();
    const catalog = supplementsFromCsv(
      'Supplement ID,Supplement Name,Generic / Active Ingredient,Category,Subcategory,Form,Unit Type,Strength per Unit,Strength Unit,Composition per Unit (label),Serving Size (units),Serving Weight/Volume,Serving W/V Unit,Typical Adult Dose,Typical Units per Dose (min),Typical Units per Dose (max),Dose Frequency,Doses per Week,Timing,Typical Duration,Typical Max Daily Amount,RDA/AI Adult Male,RDA/AI Adult Female,RDA/AI Pregnancy,RDA/AI Lactation,Tolerable Upper Limit (adult/day),RDA/UL Unit,RDA/UL Source,Dose vs UL,Target Use / Common Indication,Who Commonly Uses,Diet Suitability,Rx or OTC (India),Regulatory Category,Key Interactions,Contraindications / Cautions,Common Side Effects,Example Brands Sold in India,Common Pack Sizes,Calories per Serving (kcal),Protein per Serving (g),Dose Source / Reference,Confidence,Notes\nSU9,Test omega,EPA/DHA,Fats,Omega,Softgel,softgel,500,mg,,1,,,1 softgel daily,1,2,Once daily,7,With food,Ongoing,2,,,,,,,,,,,,,,,,,,,,,,,,"",Medium,""\n',
    );
    expect(catalog[0]).toMatchObject({
      id: 'SU9',
      name: 'Test omega',
      unitType: 'softgel',
      doseMin: 1,
      doseMax: 2,
      timing: 'With food',
    });
    expect(loadSupplements().find((item) => item.id === 'SU001')?.form).toBe('Sachet (granules)');
    expect(getSupplement('missing')).toBeNull();
  });

  it('keeps the refresh token out of the sheet path used by tests', () => {
    process.env.DATA_FILE = 'data/e2e-store.json';
    process.env.CLIENTS_SPREADSHEET_ID = 'sheet';
    expect(usesGoogle()).toBe(false);
    delete process.env.DATA_FILE;
    expect(usesGoogle()).toBe(true);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrablox-google-'));
    process.env.GOOGLE_TOKEN_FILE = path.join(dir, 'token.json');
    delete process.env.GOOGLE_REFRESH_TOKEN;
    expect(loadRefreshToken()).toBe('');
    expect(googleConnected()).toBe(false);
    saveRefreshToken('refresh-1');
    delete process.env.GOOGLE_REFRESH_TOKEN;
    expect(loadRefreshToken()).toBe('refresh-1');

    const envFile = path.join(dir, '.env');
    writeEnvAssignment(envFile, 'GOOGLE_REFRESH_TOKEN', 'refresh-1');
    writeEnvAssignment(envFile, 'GOOGLE_REFRESH_TOKEN', 'refresh-2');
    expect(fs.readFileSync(envFile, 'utf8')).toContain('GOOGLE_REFRESH_TOKEN=refresh-2');
    expect(googleAuthUrl('http://localhost:3847', 'state').searchParams.get('redirect_uri')).toBe(
      'http://localhost:3847/api/google/callback',
    );
  });

  it('refreshes a token and reads and writes the spreadsheet', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client';
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    process.env.GOOGLE_REFRESH_TOKEN = 'refresh';
    process.env.CLIENTS_SPREADSHEET_ID = 'sheet-id';
    process.env.DRIVE_FOLDER_ID = 'folder-id';
    process.env.LOCAL_STORE_FILE = path.join(os.tmpdir(), 'missing-store.json');
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, options) => {
        calls.push(String(url));
        if (String(url).includes('oauth2.googleapis.com/token')) {
          return jsonResponse({ access_token: 'access', expires_in: 3600 });
        }
        if (String(url).includes('fields=sheets')) {
          return jsonResponse({ sheets: [{ properties: { title: 'Sheet1' } }] });
        }
        if (String(url).includes(':batchUpdate')) return jsonResponse({});
        if (String(url).includes(':clear')) return jsonResponse({});
        if (options?.method === 'PUT') return jsonResponse({});
        if (String(url).includes('/values/')) return jsonResponse({ values: [['id', 'json']] });
        if (String(url).includes('upload')) return jsonResponse({ id: 'drive-1' });
        if (String(url).includes('alt=media'))
          return new Response(new Uint8Array([1, 2]), { status: 200 });
        return jsonResponse({}, 404);
      }),
    );

    expect(await accessToken()).toBe('access');
    expect(await accessToken()).toBe('access');
    const db = await readSheetDatabase();
    expect(db.clients).toEqual([]);
    await writeSheetDatabase({
      clients: [
        {
          id: 'c1',
          fullName: 'Asha',
          email: '',
          phone: '',
          dateOfBirth: '',
          heightCm: null,
          goal: '',
          dietaryPreferences: '',
          allergies: '',
          notes: '',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          progress: [],
          reports: [],
          photos: [],
          mealPlans: [],
          history: [],
        },
      ],
    });
    expect(await uploadDriveFile('labs.pdf', 'application/pdf', Buffer.from('hi'))).toBe('drive-1');
    expect(Buffer.from(await downloadDriveFile('drive-1'))).toEqual(Buffer.from([1, 2]));
    expect(calls.some((url) => url.includes(':batchUpdate'))).toBe(true);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (String(url).includes('oauth2.googleapis.com/token')) {
          return jsonResponse({ access_token: 'access', expires_in: 3600 });
        }
        if (String(url).includes('fields=sheets')) {
          return jsonResponse({ sheets: [{ properties: { title: 'Records' } }] });
        }
        if (String(url).includes('alt=media')) return new Response(null, { status: 404 });
        return jsonResponse({
          values: [
            ['id', 'json'],
            ['c1', JSON.stringify({ id: 'c1', fullName: 'Asha' })],
          ],
        });
      }),
    );
    resetGoogleSession();
    expect((await readSheetDatabase()).clients[0].fullName).toBe('Asha');
    expect(await downloadDriveFile('missing')).toBeNull();
    expect(() =>
      clientsFromRows([
        ['id', 'json'],
        ['c1', '{'],
      ]),
    ).toThrow(StorageError);

    delete process.env.GOOGLE_REFRESH_TOKEN;
    process.env.GOOGLE_TOKEN_FILE = path.join(os.tmpdir(), 'no-token.json');
    resetGoogleSession();
    await expect(accessToken()).rejects.toThrow('Connect Google');
    const denied = await withStorage(async () => {
      throw new StorageError('Connect Google to open your records.');
    })(new Request('http://localhost/api/clients'), { params: Promise.resolve({}) });
    expect(denied.status).toBe(503);
  });

  it('starts and finishes the Google connection', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client';
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrablox-oauth-'));
    process.env.GOOGLE_TOKEN_FILE = path.join(dir, 'token.json');
    process.env.GOOGLE_ENV_FILE = path.join(dir, '.env');
    const start = await googleStart(new NextRequest('http://localhost:3847/api/google/start'));
    expect(start.status).toBe(307);
    expect(start.headers.get('location')).toContain('accounts.google.com');
    const state = start.cookies.get('nutrablox_google_state')?.value;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ refresh_token: 'refresh-new' })),
    );
    const callback = await googleCallback(
      new NextRequest(`http://localhost:3847/api/google/callback?code=abc&state=${state}`, {
        headers: { cookie: `nutrablox_google_state=${state}` },
      }),
    );
    expect(callback.headers.get('location')).toContain('google=connected');
    expect(fs.readFileSync(process.env.GOOGLE_ENV_FILE, 'utf8')).toContain(
      'GOOGLE_REFRESH_TOKEN=refresh-new',
    );

    const interrupted = await googleCallback(
      new NextRequest('http://localhost:3847/api/google/callback?error=access_denied'),
    );
    expect(interrupted.headers.get('location')).toContain('googleError=');

    delete process.env.GOOGLE_CLIENT_ID;
    const missing = await googleStart(new NextRequest('http://localhost:3847/api/google/start'));
    expect(missing.headers.get('location')).toContain('GOOGLE_CLIENT_ID');
  });

  it('reports a refused Google token exchange', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client';
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ error_description: 'Invalid code.' }, 400)),
    );
    await expect(
      exchangeAuthCode('bad', 'http://localhost:3847/api/google/callback'),
    ).rejects.toThrow('Invalid code.');
  });
});
