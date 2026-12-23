import { BRANCH_COOKIE, SIDEBAR_COOKIE, TEST_MODE_COOKIE } from './cookies';

// What the panel remembers between visits (the branch, test mode, the sidebar, the language). The
// browser never writes these cookies itself: it asks `/api/preferences`, and the server sets them
// HttpOnly. So a proxy or a hardened server that makes every cookie HttpOnly changes nothing, and a
// script on the page cannot forge them.
export const PREFERENCES = {
  // A branch code, or empty for "every branch".
  branch: { cookie: BRANCH_COOKIE, valid: (value: string) => /^[A-Za-z0-9_-]{0,32}$/.test(value) },
  testMode: { cookie: TEST_MODE_COOKIE, valid: (value: string) => ['on', ''].includes(value) },
  sidebar: {
    cookie: SIDEBAR_COOKIE,
    valid: (value: string) => ['collapsed', 'open'].includes(value),
  },
  language: { cookie: 'NEXT_LOCALE', valid: (value: string) => ['en', 'ne'].includes(value) },
} as const;

export type PreferenceName = keyof typeof PREFERENCES;

export const isPreferenceName = (name: unknown): name is PreferenceName =>
  typeof name === 'string' && Object.hasOwn(PREFERENCES, name);

export const ONE_YEAR_SECONDS = 31_536_000;
