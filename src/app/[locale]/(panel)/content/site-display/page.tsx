import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { SiteDisplayScreen } from '@/features/site-display';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/content/site-display'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'contentSection.tabs' });
  return { title: t('siteDisplay') };
}

export default async function SiteDisplayPage({
  params,
}: PageProps<'/[locale]/content/site-display'>) {
  await resolveLocale(params);
  return <SiteDisplayScreen />;
}
