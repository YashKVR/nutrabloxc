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
import { readDb, writeDb } from './store.js';

function nowIso() {
  return new Date().toISOString();
}

export function listClients() {
  return readDb()
    .clients.map((client) => presentClient(client))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** @param {string} id */
export function getClient(id) {
  const client = readDb().clients.find((item) => item.id === id);
  return client ? presentClient(client) : null;
}

/** @param {Record<string, unknown>} input */
export function createClient(input) {
  const result = buildClient(input, { id: randomUUID(), now: nowIso() });
  if (!result.ok) return result;
  const db = readDb();
  db.clients.push(result.client);
  writeDb(db);
  return result;
}

/**
 * @param {string} id
 * @param {Record<string, unknown>} input
 * @returns {{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, changed: boolean, client: import('./clients.js').Client }}
 */
export function updateClient(id, input) {
  const db = readDb();
  const index = db.clients.findIndex((client) => client.id === id);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = presentClient(db.clients[index]);
  const result = applyClientUpdate(current, input, {
    now: nowIso(),
    historyId: randomUUID(),
  });
  if (!result.ok || !result.changed) return result;
  db.clients[index] = result.client;
  writeDb(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @returns {{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, entry: import('./clients.js').ProgressEntry, client: import('./clients.js').Client }}
 */
export function addClientProgress(clientId, input) {
  const db = readDb();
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
  writeDb(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @param {import('./clients.js').StoredFile[]} [files]
 * @returns {{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, report: import('./clients.js').ReportEntry, client: import('./clients.js').Client }}
 */
export function addClientReport(clientId, input, files = []) {
  const db = readDb();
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
  writeDb(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @param {import('./clients.js').StoredFile | null} image
 * @returns {{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, photo: import('./clients.js').ProgressPhoto, client: import('./clients.js').Client }}
 */
export function addClientPhoto(clientId, input, image) {
  const db = readDb();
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
  writeDb(db);
  return result;
}

/**
 * @param {string} clientId
 * @param {Record<string, unknown>} input
 * @returns {{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, mealPlan: import('./clients.js').MealPlan, client: import('./clients.js').Client }}
 */
export function addClientMealPlan(clientId, input) {
  const db = readDb();
  const index = db.clients.findIndex((client) => client.id === clientId);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = presentClient(db.clients[index]);
  const result = addMealPlan(current, input, {
    id: randomUUID(),
    historyId: randomUUID(),
    now: nowIso(),
  });
  if (!result.ok) return result;
  db.clients[index] = result.client;
  writeDb(db);
  return result;
}
