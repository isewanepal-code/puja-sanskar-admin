import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PatroScreen } from '@/features/content';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/content/patro'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'contentSection.tabs' });
  return { title: t('patro') };
}

export default async function PatroPage({ params }: PageProps<'/[locale]/content/patro'>) {
  await resolveLocale(params);
  return <PatroScreen />;
}
