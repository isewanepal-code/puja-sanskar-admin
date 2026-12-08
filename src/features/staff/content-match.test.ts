import { describe, expect, it } from 'vitest';

import { matchIn } from './content-match';

describe('matchIn', () => {
  const profile = {
    phone: '+977-9851087483',
    address: 'Baneshwor-10',
    whatsappNumber: '9851087483',
  };

  it('finds a number however it is written', () => {
    expect(matchIn(profile, '9851087483')?.field).toBe('phone');
    expect(matchIn(profile, '+977 985-1087483')?.field).toBe('phone');
  });

  it('finds words, including nested ones, and ignores ids and links', () => {
    expect(matchIn(profile, 'baneshwor')?.field).toBe('address');
    expect(matchIn({ areas: [{ city: 'Lalitpur' }] }, 'lalit')?.value).toBe('Lalitpur');
    expect(matchIn({ id: 'abc123', imageUrl: 'https://x/abc' }, 'abc')).toBeNull();
  });
});
