import { navigation, type NavSection } from '@/config/navigation';
import en from '@/i18n/messages/en.json';
import ne from '@/i18n/messages/ne.json';

import pagesEn from './pages.json';
import pagesNe from './pages.ne.json';

type ResourceText = {
  title?: string;
  about?: string;
  fields?: Record<string, unknown>;
  hints?: Record<string, unknown>;
};
type Entry = { resources: string[]; does: string[] };

export type FieldRow = [name: string, meaning: string];
export type PageEntry = {
  key: NavSection['key'];
  href: string;
  name: string;
  purpose: string;
  does: string[];
  tables: { key: string; title: string; rows: FieldRow[] }[];
};
export type PageGroup = { key: string; name: string; pages: PageEntry[] };

const text = (value: unknown) => (typeof value === 'string' ? value : '');

// Every page of the sidebar, in its order. What a page does is written by hand (pages.json); the
// boxes and columns are read from the screens' own texts, so they are named as on the screen.
export function pageReference(locale: string): PageGroup[] {
  const nepali = locale === 'ne';
  const messages = nepali ? ne : en;
  const manual = nepali ? pagesNe : pagesEn;
  const pages = manual.pages as Record<string, Entry>;
  const own = manual.fields as Record<string, string>;
  const resources = messages.resources as unknown as Record<string, ResourceText>;
  const help = messages.fieldGuide.help as Record<string, string>;
  const sections = messages.panel.sections as Record<string, string>;
  const purposes = messages.panel.sectionHelp as Record<string, string>;
  const groups = messages.panel.groups as Record<string, string>;

  const table = (key: string) => {
    const resource = resources[key];
    const rows = Object.entries(resource?.fields ?? {}).flatMap<FieldRow>(([field, label]) =>
      typeof label === 'string'
        ? [[label, text(resource?.hints?.[field]) || help[field] || own[field] || '']]
        : [],
    );
    return { key, title: resource?.title ?? '', rows };
  };

  return navigation.map((group) => ({
    key: group.key,
    name: groups[group.key] ?? '',
    pages: group.sections.map((section) => ({
      key: section.key,
      href: section.href,
      name: sections[section.key] ?? section.key,
      purpose: purposes[section.key] ?? '',
      does: pages[section.key]?.does ?? [],
      tables: (pages[section.key]?.resources ?? []).map(table),
    })),
  }));
}
