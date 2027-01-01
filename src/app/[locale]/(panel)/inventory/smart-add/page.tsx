import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/navigation';
import { SmartAddPage } from '@/features/inventory';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/inventory/smart-add'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'inventory.smartAdd' });
  return { title: t('title') };
}

export default async function SmartAdd({ params }: PageProps<'/[locale]/inventory/smart-add'>) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'inventory.smartAdd' });
  return (
    <>
      <PageHeader title={t('title')} intro={t('intro')} />
      <SmartAddPage />
    </>
  );
}
