export type PatroDay = {
  day: number;
  adDay?: number;
  tithi: string;
  events: string;
  isHoliday: boolean;
};
export type PatroMonth = { year: number; month: number; days: PatroDay[] };

const MONTHS = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
];
// Other spellings the patro files use.
const ALIASES: Record<string, number> = {
  बैशाख: 1,
  जेष्ठ: 2,
  आषाढ: 3,
  श्रावण: 4,
  भाद्र: 5,
  आश्विन: 6,
  कार्तिक: 7,
  मङ्सिर: 8,
  मंसीर: 8,
  पौष: 9,
  पुष: 9,
  फाल्गुण: 11,
  फाल्गुन: 11,
  चैत्र: 12,
};

export const patroMonthName = (month: number) => MONTHS[month - 1] ?? '';

const latinDigits = (value: string) =>
  value.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966));

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

type Raw = { metadata?: { np?: unknown }; days?: unknown };

// One month of the published patro files: its name in metadata.np ("मंसिर २०८३") and a grid of
// days whose empty cells pad the weeks. Null when the file is something else.
export function parsePatroMonth(source: string): PatroMonth | null {
  let raw: Raw;
  try {
    raw = JSON.parse(source) as Raw;
  } catch {
    return null;
  }
  const [name = '', yearText = ''] = text(raw?.metadata?.np).split(/\s+/);
  const month = MONTHS.indexOf(name) + 1 || ALIASES[name] || 0;
  const year = Number(latinDigits(yearText));
  if (!month || !year || !Array.isArray(raw.days)) return null;

  const days = (raw.days as Record<string, unknown>[]).flatMap((cell) => {
    const day = Number(latinDigits(text(cell.n)));
    if (!day) return [];
    return [
      {
        day,
        adDay: Number(text(cell.e)) || undefined,
        tithi: text(cell.t).slice(0, 60),
        events: text(cell.f).replace(/^-+$/, '').slice(0, 500),
        isHoliday: cell.h === true,
      },
    ];
  });
  return days.length ? { year, month, days } : null;
}
