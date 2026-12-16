'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { pagePermission } from '@/config/navigation';
import { can } from '@/config/permissions';
import { usePathname } from '@/i18n/navigation';

// The sidebar hides what a role may not open; this refuses it when the address is typed. The API
// checks every request anyway, so this only spares staff a page full of errors.
export function PageGuard({
  permissions,
  children,
}: {
  permissions: readonly string[];
  children: ReactNode;
}) {
  const t = useTranslations('panel.noAccess');
  const pathname = usePathname();
  if (can(permissions, pagePermission(pathname))) return children;
  return (
    <div role="alert" className="mx-auto max-w-md rounded-xl border border-border bg-card p-6">
      <h1 className="font-heading text-xl font-semibold">{t('title')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('note')}</p>
    </div>
  );
}
