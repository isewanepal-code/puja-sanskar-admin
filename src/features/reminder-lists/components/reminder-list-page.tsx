'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { request } from '@/lib/api';

import type { ReminderList } from '../resources';
import { ReminderListEditor } from './reminder-list-editor';
import { LoadingState } from '@/components/feedback';

// A saved list opened for change.
export function ReminderListPage({ id }: { id: string }) {
  const t = useTranslations('reminderLists');
  const list = useQuery({
    queryKey: ['reminderLists', id],
    queryFn: () => request<ReminderList>('GET', `/admin/reminder-lists/${id}`),
  });
  if (list.isPending) return <LoadingState />;
  if (list.isError || !list.data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('notFound')}
      </p>
    );
  }
  return <ReminderListEditor key={list.data.updatedAt} existing={list.data} />;
}

export function NewReminderListPage() {
  return <ReminderListEditor />;
}
