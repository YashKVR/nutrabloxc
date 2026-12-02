import fs from 'node:fs';
import path from 'node:path';
import { loadRefreshToken } from './google-config.js';
import { StorageError } from './storage-error.js';

const SHEET = 'Records';

/** @type {{ token: string, expiresAt: number, ready: boolean }} */
let session = { token: '', expiresAt: 0, ready: false };

export function resetGoogleSession() {
  session = { token: '', expiresAt: 0, ready: false };
}

/**
 * @param {Response} response
 * @param {string} fallback
 */
async function failureMessage(response, fallback) {
  /** @type {{ error?: { message?: string } | string, error_description?: string }} */
  let data = {};
  try {
    data = await response.json();
  } catch {
    return fallback;
  }
  const message =
    (typeof data.error === 'object' && data.error?.message) ||
    data.error_description ||
    (typeof data.error === 'string' ? data.error : '');
  if (typeof message === 'string' && message && message.length < 300) return message;
  return fallback;
}

export async function accessToken() {
  if (session.token && session.expiresAt > Date.now() + 30_000) return session.token;
  const refreshToken = loadRefreshToken();
  if (!refreshToken) throw new StorageError('Connect Google to open your records.');
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  if (!clientId || !clientSecret) {
    throw new StorageError('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required.');
  }
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new StorageError(
      data.error_description || 'Google sign-in expired. Connect Google again.',
    );
  }
  session.token = data.access_token;
  session.expiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;
  return session.token;
}

/**
 * @param {string} code
 * @param {string} redirectUri
 */
export async function exchangeAuthCode(code, redirectUri) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.refresh_token) {
    throw new StorageError(
      data.error_description ||
        'Google did not return a refresh token. Connect again and allow access.',
    );
  }
  return data.refresh_token;
}

/**
 * @param {string} token
 * @param {string} url
 * @param {RequestInit} [options]
 */
async function googleFetch(token, url, options = {}) {
  const headers = new Headers(options.headers);
  headers.set('authorization', `Bearer ${token}`);
  if (options.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const response = await fetch(url, { ...options, headers });
  return response;
}

function spreadsheetId() {
  const id = process.env.CLIENTS_SPREADSHEET_ID || '';
  if (!id) throw new StorageError('CLIENTS_SPREADSHEET_ID is required.');
  return id;
}

/** @param {string} token */
async function ensureRecordsSheet(token) {
  if (session.ready) return;
  const id = spreadsheetId();
  const meta = await googleFetch(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=sheets.properties.title`,
  );
  if (!meta.ok)
    throw new StorageError(await failureMessage(meta, 'Could not open the spreadsheet.'));
  const body = await meta.json();
  const titles = (body.sheets ?? []).map(
    (/** @type {{ properties?: { title?: string } }} */ sheet) => sheet.properties?.title,
  );
  if (!titles.includes(SHEET)) {
    const created = await googleFetch(
      token,
      `https://sheets.googleapis.com/v4/spreadsheets/${id}:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: SHEET } } }] }),
      },
    );
    if (!created.ok) {
      throw new StorageError(await failureMessage(created, 'Could not prepare the spreadsheet.'));
    }
  }
  session.ready = true;
}

/** @param {string[][]} rows */
export function clientsFromRows(rows) {
  /** @type {import('./clients.js').Client[]} */
  const clients = [];
  for (const row of rows.slice(1)) {
    if (!row?.[1]) continue;
    try {
      clients.push(JSON.parse(row[1]));
    } catch {
      throw new StorageError('A client row in the spreadsheet could not be read.');
    }
  }
  return { clients };
}

/** @param {import('./store.js').Database} db */
function rowsFromDatabase(db) {
  return [['id', 'json'], ...db.clients.map((client) => [client.id, JSON.stringify(client)])];
}

/**
 * @param {import('./clients.js').Client} client
 * @param {string} token
 */
async function moveClientFiles(client, token) {
  const { readClientFile } = await import('./uploads.js');
  const files = [
    ...(client.reports ?? []).flatMap((report) => report.files ?? []),
    ...(client.photos ?? []).map((photo) => photo.image).filter(Boolean),
  ];
  for (const file of files) {
    if (!file || file.driveFileId) continue;
    const bytes = readClientFile(client.id, file.storedName);
    if (!bytes) continue;
    file.driveFileId = await uploadDriveBytes(token, file.name, file.type, bytes);
  }
}

function localDatabase() {
  const file = process.env.LOCAL_STORE_FILE || path.join(process.cwd(), 'data', 'store.json');
  if (!fs.existsSync(file)) return { clients: [] };
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** @param {string} token @param {import('./store.js').Database} db */
async function writeRows(token, db) {
  const id = spreadsheetId();
  await ensureRecordsSheet(token);
  const range = encodeURIComponent(`${SHEET}!A:B`);
  const cleared = await googleFetch(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${range}:clear`,
    { method: 'POST', body: '{}' },
  );
  if (!cleared.ok)
    throw new StorageError(await failureMessage(cleared, 'Could not update the spreadsheet.'));
  const written = await googleFetch(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${range}?valueInputOption=RAW`,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: `${SHEET}!A:B`,
        majorDimension: 'ROWS',
        values: rowsFromDatabase(db),
      }),
    },
  );
  if (!written.ok)
    throw new StorageError(await failureMessage(written, 'Could not update the spreadsheet.'));
}

export async function readSheetDatabase() {
  const token = await accessToken();
  await ensureRecordsSheet(token);
  const id = spreadsheetId();
  const response = await googleFetch(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(`${SHEET}!A:B`)}`,
  );
  if (!response.ok)
    throw new StorageError(await failureMessage(response, 'Could not read the spreadsheet.'));
  const body = await response.json();
  const rows = body.values ?? [];
  const dataRows = rows.slice(1).filter((/** @type {string[]} */ row) => row?.[0] || row?.[1]);
  if (dataRows.length > 0) return clientsFromRows(rows);
  const imported = localDatabase();
  for (const client of imported.clients ?? []) await moveClientFiles(client, token);
  await writeRows(token, imported);
  return imported;
}

/** @param {import('./store.js').Database} db */
export async function writeSheetDatabase(db) {
  const token = await accessToken();
  await writeRows(token, db);
}

/**
 * @param {string} token
 * @param {string} name
 * @param {string} type
 * @param {Buffer} bytes
 */
async function uploadDriveBytes(token, name, type, bytes) {
  const folderId = process.env.DRIVE_FOLDER_ID || '';
  if (!folderId) throw new StorageError('DRIVE_FOLDER_ID is required.');
  const boundary = `nutrablox${Date.now()}`;
  const meta = JSON.stringify({ name, parents: [folderId] });
  const head = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${type || 'application/octet-stream'}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--`);
  const response = await googleFetch(
    token,
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: { 'content-type': `multipart/related; boundary=${boundary}` },
      body: Buffer.concat([head, bytes, tail]),
    },
  );
  if (!response.ok)
    throw new StorageError(await failureMessage(response, 'Could not upload the file.'));
  const data = await response.json();
  if (!data.id) throw new StorageError('Could not upload the file.');
  return data.id;
}

/**
 * @param {string} name
 * @param {string} type
 * @param {Buffer} bytes
 */
export async function uploadDriveFile(name, type, bytes) {
  return uploadDriveBytes(await accessToken(), name, type, bytes);
}

/** @param {string} fileId */
export async function downloadDriveFile(fileId) {
  const token = await accessToken();
  const response = await googleFetch(
    token,
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
  );
  if (response.status === 404) return null;
  if (!response.ok)
    throw new StorageError(await failureMessage(response, 'Could not download the file.'));
  return Buffer.from(await response.arrayBuffer());
}
