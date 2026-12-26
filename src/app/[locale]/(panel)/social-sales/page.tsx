import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BranchNotice } from '@/components/navigation/branch-notice';
import { CounterSale } from '@/features/sales';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/social-sales'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'shopFloor.socialSale' });
  return { title: t('title') };
}

export default async function SocialSalesPage({ params }: PageProps<'/[locale]/social-sales'>) {
  await resolveLocale(params);
  return (
    <div className="grid gap-4">
      <BranchNotice />
      <CounterSale social />
    </div>
  );
}
