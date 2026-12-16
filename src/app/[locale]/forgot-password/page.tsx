import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ForgotForm, LoginShowcase } from '@/features/auth';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/forgot-password'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'login.forgotPage' });
  return { title: t('title') };
}

export default async function ForgotPasswordPage({
  params,
}: PageProps<'/[locale]/forgot-password'>) {
  await resolveLocale(params);

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.1fr_1fr]">
      <LoginShowcase />
      <div className="flex items-center justify-center px-4 py-10">
        <ForgotForm />
      </div>
    </main>
  );
}
