import fs from 'node:fs';
import path from 'node:path';
import { supplementsFromCsv } from './food-math.js';
import { StorageError } from './storage-error.js';

export function supplementsPath() {
  return process.env.SUPPLEMENTS_FILE || path.join(process.cwd(), 'Indian-Supplement-Database.csv');
}

/** @type {{ path: string, supplements: import('./food-math.js').Supplement[] }} */
let cache = { path: '', supplements: [] };

export function loadSupplements() {
  const file = supplementsPath();
  if (cache.path === file && cache.supplements.length > 0) return cache.supplements;
  if (!fs.existsSync(file)) throw new StorageError('The supplement list file is missing.');
  const supplements = supplementsFromCsv(fs.readFileSync(file, 'utf8'));
  if (supplements.length === 0)
    throw new StorageError('The supplement list file has no supplements.');
  cache = { path: file, supplements };
  return supplements;
}

/** @param {string} id */
export function getSupplement(id) {
  return loadSupplements().find((item) => item.id === id) ?? null;
}
