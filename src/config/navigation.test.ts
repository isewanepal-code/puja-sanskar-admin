import { describe, expect, it } from 'vitest';

import { pagePermission } from './navigation';

describe('pagePermission', () => {
  it('asks for the permission of the section a page belongs to', () => {
    expect(pagePermission('/staff')).toBe('users:read');
    expect(pagePermission('/staff/0b3f')).toBe('users:read');
  });

  it('leaves the dashboard and pages outside the menu open', () => {
    expect(pagePermission('/')).toBeUndefined();
    expect(pagePermission('/profile')).toBeUndefined();
  });
});
