'use client';

import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/navigation';
import { navigation } from '@/config/navigation';
import { usePathname } from '@/i18n/navigation';

// Offers, discounts, pandits and item groups each carry their own name from the menu.
export function MarketingHeader() {
  const t = useTranslations('panel');
  const pathname = usePathname();
  const section = navigation.flatMap((group) => group.sections).find((s) => s.href === pathname);
  return <PageHeader title={section ? t(`sections.${section.key}`) : t('groups.marketing')} />;
}
