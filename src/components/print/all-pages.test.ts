import { describe, expect, it } from 'vitest';

import { allPages } from './all-pages';

const list = (totalPages: number) => (page: number) =>
  Promise.resolve({ items: [page], meta: { totalPages } });

describe('allPages', () => {
  it('collects every page in order', async () => {
    const result = await allPages(list(3), (data) => data.items);
    expect(result.rows).toEqual([1, 2, 3]);
    expect(result.cut).toBe(false);
  });

  it('says so when a list is longer than one sheet takes', async () => {
    const result = await allPages(list(51), (data) => data.items);
    expect(result.rows).toHaveLength(50);
    expect(result.cut).toBe(true);
  });
});
