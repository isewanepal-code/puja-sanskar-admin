import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { SearchSelect } from '@/components/controls';
import { Field } from '@/components/forms/field';
import { request, type Schema } from '@/lib/api';
import { choices } from '@/lib/choices';
import { routes } from '@/lib/routes';

type RemindList = Schema<'AdminReminderListResponse'>;

// The list of things to remind the shopper of beside this package: picked from the lists made before (one
// list can serve many kits), with what it holds for this package shown under it, so nothing is a surprise.
export function KitReminders({
  tier,
  value,
  onChange,
}: {
  tier: 'BASIC' | 'STANDARD' | 'PREMIUM';
  value: string;
  onChange: (id: string) => void;
}) {
  const t = useTranslations('kitPage');
  const list = useQuery({
    queryKey: ['reminderLists', value],
    enabled: value !== '',
    queryFn: () => request<RemindList>('GET', `/admin/reminder-lists/${value}`),
  });
  const mine = list.data?.packages.find((pack) => pack.tier === tier);
  return (
    <section className="grid gap-2 rounded-lg border border-border p-4">
      <h3 className="text-sm font-semibold">{t('remindersTitle')}</h3>
      <p className="text-xs text-muted-foreground">{t('remindersNote')}</p>
      <Field label={t('remindersPick')} htmlFor="kit-reminders">
        <SearchSelect
          id="kit-reminders"
          source={choices.reminderLists}
          value={value}
          onChange={(next) => onChange(String(next))}
          placeholder={t('remindersNone')}
        />
      </Field>
      {value !== '' && list.data ? (
        mine ? (
          <div className="grid gap-1">
            <p className="text-xs text-muted-foreground">
              {t('remindersShows', { tier: t(`tier.${tier}`), count: mine.items.length })}
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {mine.items.map((item) => (
                <li key={item.variantId} className="rounded-md bg-muted px-2 py-1 text-xs">
                  {item.nameNe} · {item.label}
                  {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p role="alert" className="text-xs text-destructive">
            {t('remindersNoPackage', { tier: t(`tier.${tier}`) })}
          </p>
        )
      ) : null}
      <div>
        <Link
          href={routes.newReminderList()}
          className="text-xs text-primary underline-offset-2 hover:underline"
        >
          {t('remindersNew')}
        </Link>
      </div>
    </section>
  );
}
