import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CustomerProfileScreen } from '@/features/customers';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/customers/profile'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'customerProfile' });
  return { title: t('title') };
}

export default async function CustomerProfilePage({
  params,
}: PageProps<'/[locale]/customers/profile'>) {
  await resolveLocale(params);
  return <CustomerProfileScreen />;
}
