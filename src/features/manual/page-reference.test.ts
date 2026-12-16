import { describe, expect, it } from 'vitest';

import { navigation } from '@/config/navigation';

import { pageReference } from './page-reference';

// A new menu page, box or column must reach the manual too: these fail until it is explained.
describe.each(['en', 'ne'])('the manual’s page reference (%s)', (locale) => {
  const pages = pageReference(locale).flatMap((group) => group.pages);

  it('has every menu page, with its name, purpose and what can be done there', () => {
    expect(pages.map((page) => page.key)).toEqual(
      navigation.flatMap((group) => group.sections.map((section) => section.key)),
    );
    const thin = pages.filter((page) => !page.purpose || page.does.length === 0);
    expect(thin.map((page) => page.key)).toEqual([]);
  });

  it('explains every box and column it lists', () => {
    const missing = pages.flatMap((page) =>
      page.tables.flatMap((table) =>
        table.rows.length === 0
          ? [`${page.key}: ${table.key} has no boxes`]
          : table.rows.flatMap(([name, meaning]) =>
              meaning ? [] : [`${page.key}: ${table.key} / ${name}`],
            ),
      ),
    );
    expect(missing).toEqual([]);
  });
});
