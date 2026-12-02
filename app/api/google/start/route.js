import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { GOOGLE_STATE_COOKIE, googleAuthUrl } from '@/lib/google-config';

/** @param {import('next/server').NextRequest} request */
export function GET(request) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    const missing = request.nextUrl.clone();
    missing.pathname = '/';
    missing.search = '?googleError=Add+GOOGLE_CLIENT_ID+and+GOOGLE_CLIENT_SECRET+in+.env.local.';
    return NextResponse.redirect(missing);
  }
  const state = randomBytes(24).toString('hex');
  const response = NextResponse.redirect(googleAuthUrl(request.nextUrl.origin, state));
  response.cookies.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return response;
}
