'use client';

import Link from '@/components/ui/link';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { ResourceScreen, useResourceText } from '@/components/resource';
import { buttonVariants } from '@/components/ui/button';
import { routes } from '@/lib/routes';

import { reminderListsResource } from '../resources';

// The reminder lists, one row for each; making and changing one happens on a page of its own.
export function ReminderListsScreen() {
  const t = useTranslations('reminderLists');
  const text = useResourceText('reminderLists');
  const resource = useMemo(() => reminderListsResource(text), [text]);
  return (
    <ResourceScreen
      resource={resource}
      pages={{ create: routes.newReminderList(), edit: (row) => routes.reminderList(row.id) }}
      toolbar={
        <Link href={routes.newReminderList()} className={buttonVariants({ variant: 'primary' })}>
          {t('newList')}
        </Link>
      }
    />
  );
}
