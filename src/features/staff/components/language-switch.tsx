'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { savePreference } from '@/lib/preferences';
import { cn } from '@/lib/utils';

const LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'ne', label: 'नेपाली' },
] as const;

// Switches the panel between English and Nepali; the choice is kept in a cookie for a year.
export function LanguageSwitch({
  defaultLanguage = 'en',
  picked = true,
}: {
  defaultLanguage?: 'en' | 'ne';
  // Whether the person has chosen a language yet (the server knows; the cookie is not readable here).
  picked?: boolean;
}) {
  const t = useTranslations('panel');
  const locale = useLocale();

  // Someone who never picked a language gets the shop's default, once.
  useEffect(() => {
    if (picked || defaultLanguage === locale) return;
    void savePreference('language', defaultLanguage)
      // A full reload: the language is another part of the address, so the page starts over cleanly
      // and keeps the dark or light theme, instead of flashing white while it is rebuilt.
      .then(() => window.location.reload())
      .catch(() => undefined);
  }, [picked, defaultLanguage, locale]);

  async function choose(code: string) {
    if (code === locale) return;
    try {
      await savePreference('language', code);
    } catch {
      return;
    }
    // A full reload: the language is another part of the address, so the page starts over cleanly
    // and keeps the dark or light theme, instead of flashing white while it is rebuilt.
    window.location.reload();
  }

  return (
    <div role="group" aria-label={t('language')} className="flex rounded-md bg-muted p-0.5 text-xs">
      {LANGUAGES.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          onClick={() => void choose(code)}
          aria-pressed={code === locale}
          className={cn(
            'rounded px-2 py-1 font-medium transition-colors',
            code === locale
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
