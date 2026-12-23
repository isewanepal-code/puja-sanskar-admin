import { NextResponse, type NextRequest } from 'next/server';

import { isSameOriginWrite } from '@/lib/security/request-guard';
import { SESSION_COOKIES } from '@/lib/session';
import { isPreferenceName, ONE_YEAR_SECONDS, PREFERENCES } from '@/lib/session/preferences';

const refuse = (status: number) => NextResponse.json({ success: false }, { status });

// Remembers one choice of the signed-in staff member (see lib/session/preferences). An empty value
// forgets it.
export async function POST(request: NextRequest) {
  if (!isSameOriginWrite(request.method, request.headers)) return refuse(403);
  if (!request.cookies.has(SESSION_COOKIES.refresh)) return refuse(401);

  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    value?: unknown;
  } | null;
  if (!body || !isPreferenceName(body.name) || typeof body.value !== 'string') return refuse(400);
  const { cookie, valid } = PREFERENCES[body.name];
  if (!valid(body.value)) return refuse(400);

  const response = new NextResponse(null, { status: 204 });
  if (body.value === '') {
    response.cookies.delete(cookie);
  } else {
    response.cookies.set(cookie, body.value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: ONE_YEAR_SECONDS,
    });
  }
  return response;
}
