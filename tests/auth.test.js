// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as login } from '../app/api/login/route.js';
import { POST as logout } from '../app/api/logout/route.js';
import {
  createSessionToken,
  passwordMatches,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  sessionIsValid,
} from '../lib/auth.js';
import { isPublicPath, middleware } from '../middleware.js';

describe('password gate', () => {
  const original = process.env.APP_PASSWORD;
  afterEach(() => {
    if (original === undefined) delete process.env.APP_PASSWORD;
    else process.env.APP_PASSWORD = original;
  });

  it('accepts only the configured password and a signed session', async () => {
    delete process.env.APP_PASSWORD;
    expect(await passwordMatches('secret')).toBe(false);
    expect(await sessionIsValid('1.abc')).toBe(false);

    process.env.APP_PASSWORD = 'secret';
    expect(await passwordMatches('')).toBe(false);
    expect(await passwordMatches('nope')).toBe(false);
    expect(await passwordMatches('secret')).toBe(true);

    const now = Date.parse('2026-03-01T00:00:00.000Z');
    const token = await createSessionToken(now);
    expect(await sessionIsValid(token, now)).toBe(true);
    expect(await sessionIsValid(token, now + SESSION_MAX_AGE_SECONDS * 1000)).toBe(false);
    expect(await sessionIsValid(`${token}x`, now)).toBe(false);
    expect(await sessionIsValid('not-a-token', now)).toBe(false);
    expect(isPublicPath('/login')).toBe(true);
    expect(isPublicPath('/api/login')).toBe(true);
    expect(isPublicPath('/')).toBe(false);
  });

  it('sets a session cookie and blocks unsigned requests', async () => {
    delete process.env.APP_PASSWORD;
    const missing = await login(
      new Request('http://localhost/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'secret' }),
      }),
    );
    expect(missing.status).toBe(500);

    process.env.APP_PASSWORD = 'secret';
    const wrong = await login(
      new Request('http://localhost/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 12 }),
      }),
    );
    expect(wrong.status).toBe(401);

    const signedIn = await login(
      new Request('http://localhost/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'secret' }),
      }),
    );
    expect(signedIn.status).toBe(200);
    const token = signedIn.cookies.get(SESSION_COOKIE)?.value;
    expect(token).toBeTruthy();
    expect(await sessionIsValid(token)).toBe(true);

    const page = await middleware(new NextRequest('http://localhost/clients/new'));
    expect(page.status).toBe(307);
    expect(page.headers.get('location')).toBe('http://localhost/login');

    const api = await middleware(new NextRequest('http://localhost/api/clients'));
    expect(api.status).toBe(401);

    const open = await middleware(
      new NextRequest('http://localhost/', { headers: { cookie: `${SESSION_COOKIE}=${token}` } }),
    );
    expect(open.headers.get('x-middleware-next')).toBe('1');

    const loginPage = await middleware(new NextRequest('http://localhost/login'));
    expect(loginPage.headers.get('x-middleware-next')).toBe('1');

    const signedOut = await logout(new Request('http://localhost/api/logout', { method: 'POST' }));
    expect(signedOut.status).toBe(307);
    expect(signedOut.headers.get('location')).toBe('http://localhost/login');
    expect(signedOut.cookies.get(SESSION_COOKIE)?.value).toBe('');
  });
});
