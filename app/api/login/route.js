import { NextResponse } from 'next/server';
import {
  createSessionToken,
  passwordMatches,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/auth';

/** @param {Request} request */
export async function POST(request) {
  if (!process.env.APP_PASSWORD) {
    return NextResponse.json({ error: 'APP_PASSWORD is not set.' }, { status: 500 });
  }
  const body = await request.json();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!(await passwordMatches(password))) {
    return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions());
  return response;
}
