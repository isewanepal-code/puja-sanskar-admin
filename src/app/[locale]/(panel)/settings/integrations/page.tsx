import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { IntegrationsScreen } from '@/features/integrations';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/settings/integrations'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'integrations' });
  return { title: t('title') };
}

export default async function IntegrationsPage({
  params,
}: PageProps<'/[locale]/settings/integrations'>) {
  await resolveLocale(params);
  return <IntegrationsScreen />;
}
