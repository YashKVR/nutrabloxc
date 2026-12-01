import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readDb, storePath, writeDb } from '../lib/store.js';
import { useTempDatabase } from './temp-db.js';

describe('store', () => {
  useTempDatabase();

  it('starts empty and round-trips records', () => {
    expect(readDb()).toEqual({ clients: [] });
    writeDb({ clients: [{ id: '1' }] });
    expect(readDb().clients).toEqual([{ id: '1' }]);
    expect(storePath()).toBe(process.env.DATA_FILE);
  });

  it('creates a nested data directory', () => {
    const nested = path.join(process.env.DATA_FILE, '..', 'nested', 'store.json');
    process.env.DATA_FILE = nested;
    writeDb({ clients: [] });
    expect(readDb()).toEqual({ clients: [] });
  });
});
