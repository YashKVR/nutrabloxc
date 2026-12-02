import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function filesRoot() {
  return process.env.FILES_DIR || path.join(process.cwd(), 'data', 'files');
}

/**
 * @param {FormDataEntryValue} item
 * @returns {item is File}
 */
export function isUploadedFile(item) {
  return item instanceof File && item.size > 0;
}

/** @param {File} file */
export function imageContentType(file) {
  if (file.type.startsWith('image/')) return file.type;
  if (/\.png$/i.test(file.name)) return 'image/png';
  if (/\.jpe?g$/i.test(file.name)) return 'image/jpeg';
  if (/\.gif$/i.test(file.name)) return 'image/gif';
  if (/\.webp$/i.test(file.name)) return 'image/webp';
  return '';
}

/**
 * @param {string} clientId
 * @param {File} file
 * @returns {Promise<import('./clients.js').StoredFile>}
 */
export async function saveClientFile(clientId, file) {
  const id = randomUUID();
  const base =
    path
      .basename(file.name)
      .replace(/[^\w.\- ]+/g, '_')
      .slice(0, 80) || 'file';
  const storedName = `${id}-${base}`;
  const dir = path.join(filesRoot(), clientId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, storedName), Buffer.from(await file.arrayBuffer()));
  return {
    id,
    name: path.basename(file.name) || 'file',
    type: imageContentType(file) || file.type || 'application/octet-stream',
    size: file.size,
    storedName,
  };
}

/**
 * @param {string} clientId
 * @param {string} storedName
 * @returns {Buffer | null}
 */
export function readClientFile(clientId, storedName) {
  if (!storedName || storedName.includes('..') || /[/\\]/.test(storedName)) return null;
  const root = path.resolve(filesRoot());
  const full = path.resolve(root, clientId, storedName);
  if (!full.startsWith(`${root}${path.sep}`)) return null;
  if (!fs.existsSync(full)) return null;
  return fs.readFileSync(full);
}
