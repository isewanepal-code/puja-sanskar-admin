import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ReportIndex } from '@/features/reports';
import { getMe } from '@/features/staff';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/reports/all'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'panel.sections' });
  return { title: t('allReports') };
}

export default async function AllReportsPage({ params }: PageProps<'/[locale]/reports/all'>) {
  await resolveLocale(params);
  const me = await getMe();
  return <ReportIndex permissions={me.permissions} />;
}
