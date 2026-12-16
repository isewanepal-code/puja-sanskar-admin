import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AnalysisReport } from '@/features/reports';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/reports/analysis'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'panel.sections' });
  return { title: t('analysis') };
}

export default async function AnalysisPage({ params }: PageProps<'/[locale]/reports/analysis'>) {
  await resolveLocale(params);
  return <AnalysisReport />;
}
