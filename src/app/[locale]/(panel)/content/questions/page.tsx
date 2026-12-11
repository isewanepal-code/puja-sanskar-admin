import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { QuestionsScreen } from '@/features/content';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/content/questions'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'panel.sections' });
  return { title: t('questions') };
}

export default async function Page({ params }: PageProps<'/[locale]/content/questions'>) {
  await resolveLocale(params);
  return <QuestionsScreen />;
}
