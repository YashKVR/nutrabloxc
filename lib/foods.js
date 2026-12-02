import fs from 'node:fs';
import path from 'node:path';
import { foodsFromCsv } from './food-math.js';
import { StorageError } from './storage-error.js';

export function foodsPath() {
  return process.env.FOODS_FILE || path.join(process.cwd(), 'Indian-Food-Database.csv');
}

/** @type {{ path: string, foods: import('./food-math.js').Food[] }} */
let cache = { path: '', foods: [] };

export function loadFoods() {
  const file = foodsPath();
  if (cache.path === file && cache.foods.length > 0) return cache.foods;
  if (!fs.existsSync(file)) throw new StorageError('The food list file is missing.');
  const foods = foodsFromCsv(fs.readFileSync(file, 'utf8'));
  if (foods.length === 0) throw new StorageError('The food list file has no foods.');
  cache = { path: file, foods };
  return foods;
}

/** @param {string} id */
export function getFood(id) {
  return loadFoods().find((food) => food.id === id) ?? null;
}
