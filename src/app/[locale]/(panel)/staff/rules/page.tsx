import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RulesScreen } from '@/features/staff-accounts';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/staff/rules'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'rulesScreen' });
  return { title: t('title') };
}

export default async function RulesPage({ params }: PageProps<'/[locale]/staff/rules'>) {
  await resolveLocale(params);
  return <RulesScreen />;
}
