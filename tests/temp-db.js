import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach } from 'vitest';

export function useTempDatabase() {
  let file = '';
  let filesDir = '';
  beforeEach(() => {
    const id = `${process.pid}-${Math.random().toString(16).slice(2)}`;
    file = path.join(os.tmpdir(), `nutrablox-${id}.json`);
    filesDir = path.join(os.tmpdir(), `nutrablox-files-${id}`);
    process.env.DATA_FILE = file;
    process.env.FILES_DIR = filesDir;
  });
  afterEach(() => {
    fs.rmSync(file, { force: true });
    fs.rmSync(filesDir, { recursive: true, force: true });
    delete process.env.DATA_FILE;
    delete process.env.FILES_DIR;
  });
}
