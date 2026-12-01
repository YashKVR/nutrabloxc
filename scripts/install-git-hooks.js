import fs from 'node:fs';
import path from 'node:path';

const gitDir = path.join(process.cwd(), '.git');
if (!fs.existsSync(gitDir)) {
  process.exit(0);
}

const hooksDir = path.join(gitDir, 'hooks');
fs.mkdirSync(hooksDir, { recursive: true });
fs.writeFileSync(path.join(hooksDir, 'pre-commit'), '#!/bin/sh\nnpm run check:precommit\n', {
  mode: 0o755,
});
