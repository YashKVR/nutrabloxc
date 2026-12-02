import { randomUUID } from 'node:crypto';
import {
  addMealPlan,
  addProgress,
  addProgressPhoto,
  addReport,
  applyClientUpdate,
  buildClient,
  presentClient,
} from './clients.js';
import { loadFoods } from './foods.js';
import { readDatabase, writeDatabase } from './store.js';

function nowIso() {
  return new Date().toISOString();
}

export async function listClients() {
  const db = await readDatabase();
  return db.clients
    .map((client) => presentClient(client))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** @param {string} id */
export async function getClient(id) {
  const db = await readDatabase();
  const client = db.clients.find((item) => item.id === id);
  return client ? presentClient(client) : null;
}

/** @param {Record<string, unknown>} input */
export async function createClient(input) {
  const result = buildClient(input, { id: randomUUID(), now: nowIso() });
  if (!result.ok) return result;
  const db = await readDatabase();
  db.clients.push(result.client);
  await writeDatabase(db);
  return result;
}

/**
 * @param {string} id
 * @param {Record<string, unknown>} input
 * @returns {Promise<{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, changed: boolean, client: import('./clients.js').Client }>}
 */
export async function updateClient(id, input) {
  const db = await readDatabase();
  const index = db.clients.findIndex((client) => client.id === id);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = presentClient(db.clients[index]);
  const result = applyClientUpdate(current, input, {
    now: nowIso(),
    historyId: randomUUID(),
  });
  if (!result.ok || !result.changed) return result;
  db.clients[index] = result.client;
  await writeDatabase(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @returns {Promise<{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, entry: import('./clients.js').ProgressEntry, client: import('./clients.js').Client }>}
 */
export async function addClientProgress(clientId, input) {
  const db = await readDatabase();
  const index = db.clients.findIndex((client) => client.id === clientId);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = presentClient(db.clients[index]);
  const result = addProgress(current, input, {
    id: randomUUID(),
    historyId: randomUUID(),
    now: nowIso(),
  });
  if (!result.ok) return result;
  db.clients[index] = result.client;
  await writeDatabase(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @param {import('./clients.js').StoredFile[]} [files]
 * @returns {Promise<{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, report: import('./clients.js').ReportEntry, client: import('./clients.js').Client }>}
 */
export async function addClientReport(clientId, input, files = []) {
  const db = await readDatabase();
  const index = db.clients.findIndex((client) => client.id === clientId);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = presentClient(db.clients[index]);
  const result = addReport(current, input, {
    id: randomUUID(),
    historyId: randomUUID(),
    now: nowIso(),
    files,
  });
  if (!result.ok) return result;
  db.clients[index] = result.client;
  await writeDatabase(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @param {import('./clients.js').StoredFile | null} image
 * @returns {Promise<{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, photo: import('./clients.js').ProgressPhoto, client: import('./clients.js').Client }>}
 */
export async function addClientPhoto(clientId, input, image) {
  const db = await readDatabase();
  const index = db.clients.findIndex((client) => client.id === clientId);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = presentClient(db.clients[index]);
  const result = addProgressPhoto(current, input, {
    id: randomUUID(),
    historyId: randomUUID(),
    now: nowIso(),
    image,
  });
  if (!result.ok) return result;
  db.clients[index] = result.client;
  await writeDatabase(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @returns {Promise<{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, mealPlan: import('./clients.js').MealPlan, client: import('./clients.js').Client }>}
 */
export async function addClientMealPlan(clientId, input) {
  const db = await readDatabase();
  const index = db.clients.findIndex((client) => client.id === clientId);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = presentClient(db.clients[index]);
  const result = addMealPlan(
    current,
    input,
    {
      id: randomUUID(),
      historyId: randomUUID(),
      now: nowIso(),
    },
    loadFoods(),
  );
  if (!result.ok) return result;
  db.clients[index] = result.client;
  await writeDatabase(db);
  return result;
}
