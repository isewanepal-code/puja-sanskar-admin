import { describe, expect, it } from 'vitest';

import { toggle } from './toggle';

const all = ['money:read', 'money:write', 'money:manage', 'orders:read'];

describe('toggle', () => {
  it('ticks seeing along with changing', () => {
    expect(toggle([], 'money:write', true, all).sort()).toEqual(['money:read', 'money:write']);
  });

  it('clears the area when seeing is unticked, and leaves the others', () => {
    expect(toggle(['money:read', 'money:write', 'orders:read'], 'money:read', false, all)).toEqual([
      'orders:read',
    ]);
  });
});
