import { randomUUID } from 'node:crypto';
import { addProgress, addReport, applyClientUpdate, buildClient } from './clients.js';
import { readDb, writeDb } from './store.js';

function nowIso() {
  return new Date().toISOString();
}

export function listClients() {
  return [...readDb().clients].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** @param {string} id */
export function getClient(id) {
  return readDb().clients.find((client) => client.id === id) ?? null;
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
  const current = db.clients[index];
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
  const current = db.clients[index];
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
 * @returns {{ ok: false, error: string } | { ok: false, errors: Record<string, string> } | { ok: true, report: import('./clients.js').ReportEntry, client: import('./clients.js').Client }}
 */
export function addClientReport(clientId, input) {
  const db = readDb();
  const index = db.clients.findIndex((client) => client.id === clientId);
  if (index === -1) return { ok: false, error: 'Client not found.' };
  const current = db.clients[index];
  const result = addReport(current, input, {
    id: randomUUID(),
    historyId: randomUUID(),
    now: nowIso(),
  });
  if (!result.ok) return result;
  db.clients[index] = result.client;
  writeDb(db);
  return result;
}
