import 'server-only';

import createClient from 'openapi-fetch';
import { cookies, headers } from 'next/headers';

import { serverEnv } from '@/lib/env/server';
import { BRANCH_COOKIE, SESSION_COOKIES, TEST_MODE_COOKIE } from '@/lib/session/cookies';

import type { paths } from './schema';

// Catalogue reads, cached as the API caches them; nothing personal is sent.
export const publicApi = createClient<paths>({
  baseUrl: serverEnv.API_URL,
  redirect: 'manual',
});

export const cachedFor = (seconds: number) => ({
  fetch: (request: Request) => fetch(request, { next: { revalidate: seconds } }),
});

// Calls as the signed-in customer (or their guest cart); never cached.
export async function sessionApi() {
  const jar = await cookies();
  // The visitor's own address, so the API counts its rate limit per person, not per web server.
  const ip = (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim();
  const access = jar.get(SESSION_COOKIES.access)?.value;
  const cart = jar.get(SESSION_COOKIES.guestCart)?.value;
  const branch = jar.get(BRANCH_COOKIE)?.value;
  const testMode = serverEnv.TEST_MODE_ALWAYS || jar.get(TEST_MODE_COOKIE)?.value === 'on';
  return createClient<paths>({
    baseUrl: serverEnv.API_URL,
    redirect: 'manual',
    cache: 'no-store',
    headers: {
      ...(access && { Authorization: `Bearer ${access}` }),
      ...(ip && { 'X-Forwarded-For': ip }),
      ...(cart && { 'X-Cart-Token': cart }),
      ...(branch && { 'X-Branch': branch }),
      ...(testMode && { 'X-Test-Mode': 'on' }),
    },
  });
}
