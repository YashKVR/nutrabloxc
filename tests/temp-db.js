import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach } from 'vitest';

export function useTempDatabase() {
  let file = '';
  beforeEach(() => {
    file = path.join(
      os.tmpdir(),
      `nutrablox-${process.pid}-${Math.random().toString(16).slice(2)}.json`,
    );
    process.env.DATA_FILE = file;
  });
  afterEach(() => {
    fs.rmSync(file, { force: true });
    delete process.env.DATA_FILE;
  });
}
