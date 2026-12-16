import { describe, expect, it } from 'vitest';

import { allows } from './access';

const routes = [
  { method: 'POST', path: 'admin/brands', permissions: ['catalogue:write'] },
  { method: 'DELETE', path: 'admin/brands/:', permissions: ['catalogue:delete'] },
];

describe('allows', () => {
  it('follows what the route asks for', () => {
    expect(allows(routes, ['catalogue:write'], 'POST', '/admin/brands')).toBe(true);
    expect(allows(routes, ['catalogue:write'], 'DELETE', '/admin/brands/7')).toBe(false);
  });

  it('leaves an unlisted route to the API', () => {
    expect(allows(routes, [], 'PUT', '/admin/settings')).toBe(true);
  });
});
