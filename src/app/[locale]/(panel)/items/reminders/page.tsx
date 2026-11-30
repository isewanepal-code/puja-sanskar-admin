import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/navigation';
import { ReminderListsScreen } from '@/features/reminder-lists';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/items/reminders'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'reminderLists' });
  return { title: t('title') };
}

export default async function ReminderListsPage({
  params,
}: PageProps<'/[locale]/items/reminders'>) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'reminderLists' });
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <ReminderListsScreen />
    </div>
  );
}
