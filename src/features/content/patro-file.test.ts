import { describe, expect, it } from 'vitest';

import { parsePatroMonth } from './patro-file';

const file = JSON.stringify({
  metadata: { np: 'मंसिर २०८३' },
  days: [
    { n: '', t: '', f: '', h: false },
    { n: '४', t: 'एकादशी', f: 'हरिबोधिनी एकादशी', h: false },
  ],
});

describe('parsePatroMonth', () => {
  it('should read the month, year and days, skipping the padding cells', () => {
    expect(parsePatroMonth(file)).toEqual({
      year: 2083,
      month: 8,
      days: [{ day: 4, tithi: 'एकादशी', events: 'हरिबोधिनी एकादशी', isHoliday: false }],
    });
  });

  it('should refuse a file that is not a patro month', () => {
    expect(parsePatroMonth('{"days": []}')).toBeNull();
    expect(parsePatroMonth('not json')).toBeNull();
  });
});
