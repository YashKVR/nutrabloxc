import { NextResponse } from 'next/server';
import { SESSION_COOKIE, sessionIsValid } from '@/lib/auth';

/** @param {string} pathname */
export function isPublicPath(pathname) {
  return pathname === '/login' || pathname === '/api/login';
}

/** @param {import('next/server').NextRequest} request */
export async function middleware(request) {
  const { pathname } = request.nextUrl;
  if (isPublicPath(pathname)) return NextResponse.next();
  const signedIn = await sessionIsValid(request.cookies.get(SESSION_COOKIE)?.value);
  if (signedIn) return NextResponse.next();
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'],
};
