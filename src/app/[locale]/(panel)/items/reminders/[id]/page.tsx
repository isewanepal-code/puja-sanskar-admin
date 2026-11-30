import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ReminderListPage } from '@/features/reminder-lists';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/items/reminders/[id]'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'reminderLists' });
  return { title: t('title') };
}

export default async function ReminderListDetail({
  params,
}: PageProps<'/[locale]/items/reminders/[id]'>) {
  await resolveLocale(params);
  const { id } = await params;
  return <ReminderListPage id={id} />;
}
