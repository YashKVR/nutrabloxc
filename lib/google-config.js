import fs from 'node:fs';
import path from 'node:path';

export const GOOGLE_STATE_COOKIE = 'nutrablox_google_state';

export function usesGoogle() {
  if (process.env.DATA_FILE) return false;
  return Boolean(process.env.CLIENTS_SPREADSHEET_ID);
}

export function googleConnected() {
  return Boolean(loadRefreshToken());
}

export function tokenPath() {
  return process.env.GOOGLE_TOKEN_FILE || path.join(process.cwd(), 'data', 'google-token.json');
}

export function envFilePath() {
  return process.env.GOOGLE_ENV_FILE || path.join(process.cwd(), '.env.local');
}

export function loadRefreshToken() {
  if (process.env.GOOGLE_REFRESH_TOKEN) return process.env.GOOGLE_REFRESH_TOKEN;
  const file = tokenPath();
  if (!fs.existsSync(file)) return '';
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  return typeof parsed.refreshToken === 'string' ? parsed.refreshToken : '';
}

/** @param {string} token */
export function saveRefreshToken(token) {
  const file = tokenPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ refreshToken: token })}\n`);
  process.env.GOOGLE_REFRESH_TOKEN = token;
}

/**
 * @param {string} file
 * @param {string} key
 * @param {string} value
 */
export function writeEnvAssignment(file, key, value) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  const next = pattern.test(current)
    ? current.replace(pattern, line)
    : `${current.replace(/\s*$/, '')}\n${line}\n`;
  fs.writeFileSync(file, next.startsWith('\n') ? next.slice(1) : next);
}

/** @param {string} token */
export function persistRefreshToken(token) {
  saveRefreshToken(token);
  writeEnvAssignment(envFilePath(), 'GOOGLE_REFRESH_TOKEN', token);
}

/** @param {string} origin */
export function googleRedirectUri(origin) {
  return `${origin}/api/google/callback`;
}

/**
 * @param {string} origin
 * @param {string} state
 */
export function googleAuthUrl(origin, state) {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID || '');
  url.searchParams.set('redirect_uri', googleRedirectUri(origin));
  url.searchParams.set('response_type', 'code');
  url.searchParams.set(
    'scope',
    'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive',
  );
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', state);
  return url;
}
