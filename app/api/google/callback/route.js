import { NextResponse } from 'next/server';
import { exchangeAuthCode, resetGoogleSession } from '@/lib/google-api';
import { GOOGLE_STATE_COOKIE, googleRedirectUri, persistRefreshToken } from '@/lib/google-config';
import { StorageError } from '@/lib/storage-error';

/**
 * @param {import('next/server').NextRequest} request
 * @param {string} search
 */
function redirectHome(request, search) {
  const destination = request.nextUrl.clone();
  destination.pathname = '/';
  destination.search = search;
  const response = NextResponse.redirect(destination);
  response.cookies.set(GOOGLE_STATE_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return response;
}

/** @param {import('next/server').NextRequest} request */
export async function GET(request) {
  const code = request.nextUrl.searchParams.get('code') || '';
  const state = request.nextUrl.searchParams.get('state') || '';
  const saved = request.cookies.get(GOOGLE_STATE_COOKIE)?.value || '';
  if (request.nextUrl.searchParams.get('error') || !code || !state || state !== saved) {
    return redirectHome(request, '?googleError=Google+connection+was+interrupted.+Try+again.');
  }
  try {
    const token = await exchangeAuthCode(code, googleRedirectUri(request.nextUrl.origin));
    persistRefreshToken(token);
    resetGoogleSession();
  } catch (error) {
    const message = error instanceof StorageError ? error.message : 'Could not connect Google.';
    return redirectHome(request, `?googleError=${encodeURIComponent(message)}`);
  }
  return redirectHome(request, '?google=connected');
}
