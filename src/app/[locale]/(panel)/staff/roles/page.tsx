import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RolesScreen } from '@/features/staff-accounts';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/staff/roles'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'staffSection.tabs' });
  return { title: t('roles') };
}

export default async function RolesPage({ params }: PageProps<'/[locale]/staff/roles'>) {
  await resolveLocale(params);
  return <RolesScreen />;
}
