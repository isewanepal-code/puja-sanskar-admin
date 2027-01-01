import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/navigation';
import { QuickAddPage } from '@/features/inventory';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/inventory/quick-add'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'inventory.quickAdd' });
  return { title: t('title') };
}

export default async function QuickAdd({ params }: PageProps<'/[locale]/inventory/quick-add'>) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'inventory.quickAdd' });
  return (
    <>
      <PageHeader title={t('title')} intro={t('intro')} />
      <QuickAddPage />
    </>
  );
}
