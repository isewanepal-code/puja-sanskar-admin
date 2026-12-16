import { NextResponse, type NextRequest } from 'next/server';

import { serverEnv } from '@/lib/env/server';
import { isSameOriginWrite, publicUrl, safeNextPath } from '@/lib/security/request-guard';
import {
  clearTokens,
  refreshOnce,
  SESSION_COOKIES,
  writeTokens,
  type SessionTokens,
} from '@/lib/session';

// The API limits and locks sign-ins per client address, so it must see the visitor's, not ours.
const api = (path: string, body: unknown, client?: Headers, captcha?: string) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  // Only the last address, the one our own proxy added: whatever a browser put before it is its own word.
  const ip = client?.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  if (ip) headers['X-Forwarded-For'] = ip;
  if (captcha) headers['X-Captcha-Token'] = captcha;
  const agent = client?.get('user-agent');
  if (agent) headers['User-Agent'] = agent;
  return fetch(`${serverEnv.API_URL}/api/v1/${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    cache: 'no-store',
  });
};

export async function POST(request: NextRequest, { params }: RouteContext<'/api/auth/[action]'>) {
  if (!isSameOriginWrite(request.method, request.headers)) {
    return NextResponse.json({ success: false }, { status: 403 });
  }
  const { action } = await params;

  if (action === 'logout') {
    const refreshToken = request.cookies.get(SESSION_COOKIES.refresh)?.value;
    if (refreshToken) await api('auth/logout', { refreshToken }).catch(() => undefined);
    const response = new NextResponse(null, { status: 204 });
    clearTokens(response.cookies);
    return response;
  }

  // A reset link by email; the API answers the same whether or not the address has an account.
  if (action === 'forgot') {
    const { email, captchaToken } = (await request.json()) as {
      email?: string;
      captchaToken?: string;
    };
    const upstream = await api('auth/forgot-password', { email }, request.headers, captchaToken);
    if (upstream.ok) return new NextResponse(null, { status: 204 });
    return NextResponse.json(await upstream.json(), { status: upstream.status });
  }

  if (action !== 'login') return NextResponse.json({ success: false }, { status: 404 });

  // Staff sign in with email and password; the body passes through as typed.
  const upstream = await api('auth/login', await request.json(), request.headers);
  const payload = (await upstream.json()) as {
    data?: SessionTokens & { user: unknown };
  };
  if (!upstream.ok || !payload.data) return NextResponse.json(payload, { status: upstream.status });

  const { user, ...tokens } = payload.data;
  const response = NextResponse.json({ success: true, message: 'Signed in', data: { user } });
  writeTokens(response.cookies, tokens);
  return response;
}

// Server-rendered pages send an expired session here; it refreshes once and goes back.
export async function GET(request: NextRequest, { params }: RouteContext<'/api/auth/[action]'>) {
  const { action } = await params;
  const safeNext = safeNextPath(request.nextUrl.searchParams.get('next'));
  if (action !== 'refresh') return NextResponse.json({ success: false }, { status: 404 });

  const refreshToken = request.cookies.get(SESSION_COOKIES.refresh)?.value;
  const tokens = refreshToken ? await refreshOnce(refreshToken) : null;
  const response = NextResponse.redirect(
    publicUrl(
      tokens ? safeNext : `/login?next=${encodeURIComponent(safeNext)}`,
      request.headers,
      request.url,
    ),
  );
  if (tokens) writeTokens(response.cookies, tokens);
  else clearTokens(response.cookies);
  return response;
}
