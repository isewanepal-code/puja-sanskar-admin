import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { can } from '@/config/permissions';
import { getMe } from '@/features/staff';
import { UsersScreen } from '@/features/staff-accounts';
import { resolveLocale } from '@/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/staff'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'staffSection.tabs' });
  return { title: t('users') };
}

export default async function StaffPage({ params }: PageProps<'/[locale]/staff'>) {
  await resolveLocale(params);
  const me = await getMe();
  return (
    <UsersScreen
      canManage={can(me.permissions, 'users:write')}
      isSuperAdmin={me.roles.includes('SUPER_ADMIN')}
      permissions={me.permissions}
    />
  );
}
