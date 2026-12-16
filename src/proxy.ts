import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';

import { routing } from '@/i18n/routing';
import { routes } from '@/lib/routes';
import { publicUrl } from '@/lib/security/request-guard';
import { isExpiring, SESSION_COOKIES } from '@/lib/session';

const intl = createMiddleware(routing);

const PUBLIC_PATHS = new Set([routes.login(), routes.forgotPassword()]);

// Every page but sign-in and the forgotten password needs a session; an expiring one is refreshed before the page renders.
export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!PUBLIC_PATHS.has(pathname)) {
    const here = `${pathname}${search}`;
    const refreshToken = request.cookies.get(SESSION_COOKIES.refresh)?.value;
    if (!refreshToken)
      return NextResponse.redirect(publicUrl(routes.login(here), request.headers, request.url));
    if (isExpiring(request.cookies.get(SESSION_COOKIES.access)?.value)) {
      return NextResponse.redirect(
        publicUrl(
          `/api/auth/refresh?next=${encodeURIComponent(here)}`,
          request.headers,
          request.url,
        ),
      );
    }
  }
  return intl(request);
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
