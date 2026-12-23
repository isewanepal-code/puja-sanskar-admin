import { describe, expect, it } from 'vitest';

import { isPreferenceName, PREFERENCES } from './preferences';

describe('preferences', () => {
  it('knows only the choices the panel remembers', () => {
    expect(isPreferenceName('branch')).toBe(true);
    expect(isPreferenceName('language')).toBe(true);
    for (const other of ['refresh', 'constructor', '__proto__', '', 7, null]) {
      expect(isPreferenceName(other)).toBe(false);
    }
  });

  it('accepts a branch code, or nothing for every branch, and nothing else', () => {
    const { valid } = PREFERENCES.branch;
    expect(valid('KTM-1')).toBe(true);
    expect(valid('')).toBe(true);
    expect(valid('a;b')).toBe(false);
    expect(valid('x'.repeat(33))).toBe(false);
    expect(valid('a\r\nSet-Cookie: x=1')).toBe(false);
  });

  it('accepts only the known values of the other choices', () => {
    expect(PREFERENCES.testMode.valid('on')).toBe(true);
    expect(PREFERENCES.testMode.valid('yes')).toBe(false);
    expect(PREFERENCES.sidebar.valid('collapsed')).toBe(true);
    expect(PREFERENCES.sidebar.valid('')).toBe(false);
    expect(PREFERENCES.language.valid('ne')).toBe(true);
    expect(PREFERENCES.language.valid('fr')).toBe(false);
  });
});
