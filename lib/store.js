import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { usesGoogle } from './google-config.js';
import { readSheetDatabase, writeSheetDatabase } from './google-api.js';

/**
 * @typedef {import('./clients.js').Client} Client
 * @typedef {{ clients: Client[] }} Database
 */

export function storePath() {
  return process.env.DATA_FILE || path.join(process.cwd(), 'data', 'store.json');
}

/** @returns {Database} */
export function emptyDb() {
  return { clients: [] };
}

/** @returns {Database} */
export function readDb() {
  const file = storePath();
  if (!fs.existsSync(file)) return emptyDb();
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** @param {Database} db */
export function writeDb(db) {
  const file = storePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = path.join(os.tmpdir(), `nutrablox-${process.pid}-${Date.now()}.tmp`);
  fs.writeFileSync(temporary, `${JSON.stringify(db, null, 2)}\n`);
  fs.renameSync(temporary, file);
}

/** @returns {Promise<Database>} */
export async function readDatabase() {
  if (usesGoogle()) return readSheetDatabase();
  return readDb();
}

/** @param {Database} db */
export async function writeDatabase(db) {
  if (usesGoogle()) {
    await writeSheetDatabase(db);
    return;
  }
  writeDb(db);
}
