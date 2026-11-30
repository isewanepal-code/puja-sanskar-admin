import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { NewReminderListPage } from '@/features/reminder-lists';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/items/reminders/new'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'reminderLists' });
  return { title: t('newTitle') };
}

export default async function NewReminderList({
  params,
}: PageProps<'/[locale]/items/reminders/new'>) {
  await resolveLocale(params);
  return <NewReminderListPage />;
}
