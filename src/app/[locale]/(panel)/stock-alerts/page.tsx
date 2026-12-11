import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { StockAlertsScreen } from '@/features/content';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/stock-alerts'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'panel.sections' });
  return { title: t('stockAlerts') };
}

export default async function Page({ params }: PageProps<'/[locale]/stock-alerts'>) {
  await resolveLocale(params);
  return <StockAlertsScreen />;
}
