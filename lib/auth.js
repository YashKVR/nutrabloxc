export const SESSION_COOKIE = 'nutrablox_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function authPassword() {
  return process.env.APP_PASSWORD || '';
}

/** @param {Uint8Array} bytes */
function encodeBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/**
 * @param {Uint8Array} left
 * @param {Uint8Array} right
 */
function sameBytes(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

/** @param {string} secret @param {string} value */
async function sign(secret, value) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return encodeBase64Url(new Uint8Array(signature));
}

/** @param {number} [now] */
export async function createSessionToken(now = Date.now()) {
  const expiresAt = Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS;
  const signature = await sign(authPassword(), String(expiresAt));
  return `${expiresAt}.${signature}`;
}

/**
 * @param {string | undefined} token
 * @param {number} [now]
 */
export async function sessionIsValid(token, now = Date.now()) {
  const password = authPassword();
  if (!password || !token) return false;
  const splitAt = token.indexOf('.');
  if (splitAt <= 0) return false;
  const expiresAt = token.slice(0, splitAt);
  const signature = token.slice(splitAt + 1);
  if (!/^\d+$/.test(expiresAt) || Number(expiresAt) * 1000 <= now) return false;
  const expected = await sign(password, expiresAt);
  return sameBytes(new TextEncoder().encode(signature), new TextEncoder().encode(expected));
}

/** @param {string} password */
export async function passwordMatches(password) {
  const expected = authPassword();
  if (!expected || !password) return false;
  const [left, right] = await Promise.all([
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(password)),
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(expected)),
  ]);
  return sameBytes(new Uint8Array(left), new Uint8Array(right));
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: /** @type {'lax'} */ ('lax'),
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
