import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PaymentMethodsScreen } from '@/features/settings';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/settings/payment-methods'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'resources.paymentMethods' });
  return { title: t('title') };
}

export default async function PaymentMethodsPage({
  params,
}: PageProps<'/[locale]/settings/payment-methods'>) {
  await resolveLocale(params);
  return <PaymentMethodsScreen />;
}
