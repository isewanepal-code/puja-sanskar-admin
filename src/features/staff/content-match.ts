// Finds a typed word or number inside whatever the website shows: the shop's phone, a footer link,
// a question, a banner. Numbers are compared by their digits, so +977-9851087483 and 9851087483
// are the same number.
const digitsOf = (text: string) => text.replace(/\D/g, '').replace(/^977(?=\d{10}$)/, '');
const IGNORED = /(^|[a-z])(id|Id|At|Url|Payload)$/;

export type Match = { field: string; value: string };

export function matchIn(record: unknown, query: string): Match | null {
  const word = query.trim().toLowerCase();
  const number = /^[+\d\s-]{4,}$/.test(word) ? digitsOf(word) : '';
  const walk = (value: unknown, field: string): Match | null => {
    if (typeof value === 'string') {
      if (IGNORED.test(field)) return null;
      const hit =
        value.toLowerCase().includes(word) || (!!number && digitsOf(value).includes(number));
      return hit ? { field, value } : null;
    }
    if (value && typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        const found = walk(inner, Array.isArray(value) ? field : key);
        if (found) return found;
      }
    }
    return null;
  };
  return word.length >= 2 ? walk(record, '') : null;
}
