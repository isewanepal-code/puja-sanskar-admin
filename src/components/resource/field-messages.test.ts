import { afterEach, describe, expect, it } from 'vitest';

import { fieldProblem } from './field-messages';
import { schemaFor } from './form-values';

const first = (value: string) =>
  schemaFor([{ name: 'name', kind: 'text', required: true }], () => 'Name').safeParse({
    name: value,
  }).error?.issues[0]?.message;

describe('field messages', () => {
  afterEach(() => {
    document.documentElement.lang = 'en';
  });

  it('should name the field that was left empty', () => {
    expect(first('')).toBe('Name is required');
    document.documentElement.lang = 'ne';
    expect(first('')).toBe('Name आवश्यक छ');
  });

  it('should say a rule in Nepali with its numbers', () => {
    document.documentElement.lang = 'ne';
    expect(fieldProblem('At most 80 characters', 'नाम')).toBe('नाम: बढीमा 80 अक्षर');
    expect(fieldProblem('Only 3 available at this branch')).toBe('यो शाखामा 3 मात्र छ');
  });
});
